import "dotenv/config";
import express from "express";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import QRCode from "qrcode";
import midtrans from "midtrans-client";
import { one, all, run, db } from "./db.js";
import { hashPass, cekPass, cekPassAtauPalsu, PASS_MAKS, normHp, emailOk, buatSesi, hapusSesi, sesi, wajibLogin, batas, parseCookies } from "./auth.js";
import { periksaKonfigurasi, PRODUKSI } from "./config.js";
import { kirimKodeVerifikasi } from "./email.js";
import { syncPesanan, syncAduan, syncBazar, mulaiAntrianUlang } from "./sheets.js";
import { PRODUK, MAKS_TIKET, BAZAR, PARTYRUN_BONUS } from "../src/data/katalog.js";

periksaKonfigurasi();

const app = express();
// IP asli pengunjung hanya bisa dibaca dari header X-Forwarded-For bila server memang di belakang proxy.
// Bila tidak, header itu bisa dipalsukan untuk lolos dari pembatas percobaan. Atur TRUST_PROXY di .env.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 0));
app.disable("x-powered-by");

const MIDTRANS_ASAL = "https://app.midtrans.com https://app.sandbox.midtrans.com https://api.midtrans.com https://api.sandbox.midtrans.com https://*.midtrans.com https://*.veritrans.co.id";
// Skrip inline di index.html (pemilih tema sebelum halaman tampil) diizinkan lewat hash-nya, bukan 'unsafe-inline'
const distIndex = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist", "index.html");
const hashInline = fs.existsSync(distIndex)
  ? [...fs.readFileSync(distIndex, "utf8").matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => `'sha256-${crypto.createHash("sha256").update(m[1]).digest("base64")}'`).join(" ")
  : "";
const CSP = [
  "default-src 'self'",
  `script-src 'self' ${hashInline} ${MIDTRANS_ASAL}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' ${MIDTRANS_ASAL}`,
  `frame-src ${MIDTRANS_ASAL} https://www.google.com https://maps.google.com`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  });
  if (PRODUKSI) res.set({ "Content-Security-Policy": CSP, "Strict-Transport-Security": "max-age=31536000; includeSubDomains" });
  if (req.path.startsWith("/api/")) res.set("Cache-Control", "no-store");
  next();
});

// Tolak permintaan pengubah data dari situs lain (CSRF). Browser selalu mengirim header Origin
// untuk POST/PATCH/DELETE lintas situs. Webhook Midtrans dikecualikan (bukan dari browser).
const asalSah = () => (process.env.PUBLIC_URL || "").replace(/\/$/, "");
app.use("/api", (req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || req.path === "/notify") return next();
  const origin = req.get("origin");
  if (!origin) return next(); // bukan browser (curl, server lain) atau browser lama: dilindungi SameSite=Lax
  const host = `${req.protocol}://${req.get("host")}`;
  if (origin === host || (asalSah() && origin === asalSah())) return next();
  // Pengembangan: Vite (localhost:5173) meneruskan /api ke server ini dengan header Host yang diganti
  if (!PRODUKSI && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return next();
  return res.status(403).json({ error: "Permintaan ditolak: asal tidak dikenal." });
});

app.use(express.json({ limit: "50kb" }));
// JSON rusak atau terlalu besar: jawab 400/413, bukan 500
app.use((err, _req, res, next) => {
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Format data tidak valid." });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "Data terlalu besar." });
  next(err);
});
app.use(sesi);

// ---------- Midtrans ----------
const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
const KEY = process.env.MIDTRANS_SERVER_KEY || "";
// Mode demo aktif bila kunci Midtrans belum diisi: pembayaran disimulasikan, TIDAK ada uang berpindah.
const DEMO = !KEY || KEY.includes("xxxx");
const snap = new midtrans.Snap({ isProduction: isProd, serverKey: KEY, clientKey: process.env.MIDTRANS_CLIENT_KEY });
if (DEMO) console.log("[bayar] MODE DEMO: kunci Midtrans belum diisi, pembayaran hanya simulasi.");
else {
  // Cek kecocokan kunci dan mode: kunci Sandbox diawali "SB-", kunci Production tidak.
  const sandboxKey = KEY.startsWith("SB-");
  const ck = process.env.MIDTRANS_CLIENT_KEY || "";
  if (sandboxKey && isProd) console.warn("[bayar] PERINGATAN: kunci Sandbox (SB-...) dipakai dengan MIDTRANS_IS_PRODUCTION=true. Pembayaran akan ditolak.");
  if (!sandboxKey && !isProd) console.warn("[bayar] PERINGATAN: kunci Production dipakai dengan MIDTRANS_IS_PRODUCTION=false. Pembayaran akan ditolak.");
  if (!ck) console.warn("[bayar] PERINGATAN: MIDTRANS_CLIENT_KEY kosong. Jendela pembayaran tidak bisa dibuka.");
  else if (ck.startsWith("SB-") !== sandboxKey) console.warn("[bayar] PERINGATAN: Server Key dan Client Key berasal dari mode berbeda (Sandbox vs Production).");
  console.log(`[bayar] Midtrans ${isProd ? "PRODUCTION (uang sungguhan)" : "SANDBOX (uji coba)"} aktif.`);
}

const NAMA_METODE = {
  qris: "QRIS", gopay: "GoPay", shopeepay: "ShopeePay", credit_card: "Kartu kredit/debit",
  bank_transfer: "Virtual Account", echannel: "Mandiri Bill", cstore: "Gerai retail", akulaku: "Akulaku", kredivo: "Kredivo",
};

// Kode unik untuk tiap pembeli. Tanpa huruf/angka yang mirip (0/O, 1/I/L) agar mudah dibacakan.
const ABJAD = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
function kodeBaru(awalan) {
  for (;;) {
    const b = crypto.randomBytes(6);
    const k = awalan + "-" + [...b].map((x) => ABJAD[x % ABJAD.length]).join("");
    if (!one("SELECT 1 FROM orders WHERE kode_tiket = ?", k)) return k;
  }
}

// Satu-satunya jalan pesanan menjadi lunas: dipanggil setelah Midtrans mengonfirmasi pembayaran
// (webhook /api/notify atau cek status), atau dari simulator di mode demo. Pesanan tidak pernah
// lunas hanya karena pembeli menekan tombol bayar.
function tandaiLunas(id, metode) {
  const o = one("SELECT produk FROM orders WHERE id = ? AND status = 'pending'", id);
  if (!o) return;
  const party = o.produk === "funrun";
  // node:sqlite berjalan sinkron, jadi hitung-lalu-tulis di bawah tidak bisa disela pesanan lain
  const urutan = party ? one("SELECT COUNT(*) AS n FROM orders WHERE produk = 'funrun' AND status = 'paid'").n + 1 : null;
  const r = run(
    "UPDATE orders SET status = 'paid', dibayar = datetime('now'), metode = ?, kode_tiket = ?, urutan = ? WHERE id = ? AND status = 'pending'",
    metode || null, kodeBaru(party ? "ER27" : PRODUK[o.produk]?.grup === "tiket" ? "TK27" : "LB27"), urutan, id
  );
  if (r.changes) syncPesanan(one("SELECT * FROM orders WHERE id = ?", id)); // tanpa await: jangan tahan respons
}

// Pesanan yang tidak dibayar dalam 24 jam dianggap kedaluwarsa (Midtrans juga mengirim notifikasi "expire")
setInterval(() => {
  run("UPDATE orders SET status = 'expired' WHERE status = 'pending' AND dibuat < datetime('now', '-24 hours')");
}, 5 * 60_000).unref();

const pesananPublik = async (o) => ({
  id: o.id, item: o.nama_item, qty: o.qty, total: o.total, status: o.status, metode: o.metode,
  dibuat: o.dibuat, dibayar: o.dibayar, hadir: o.hadir, sekolah: o.sekolah, asal: o.asal,
  kode: o.kode_tiket, urutan: o.urutan, produk: o.produk,
  bonus: o.produk === "funrun" && o.urutan && o.urutan <= PARTYRUN_BONUS,
  qr: o.status === "paid" ? await QRCode.toDataURL(o.kode_tiket || o.id, { margin: 1, width: 280 }) : null,
});

// Sisa kuota sertifikat + medali EduRun, untuk ditampilkan langsung di beranda
app.get("/api/partyrun", (_, res) => {
  const lunas = one("SELECT COUNT(*) AS n FROM orders WHERE produk = 'funrun' AND status = 'paid'").n;
  res.json({ lunas, bonus: PARTYRUN_BONUS, sisaBonus: Math.max(0, PARTYRUN_BONUS - lunas) });
});

// Nama penjual dari kode tautan ?ref=, agar pembeli tahu lewat siapa ia membeli
app.get("/api/ref/:kode", (req, res) => {
  const p = one("SELECT nama, kode FROM penjual WHERE kode = ? AND aktif = 1", String(req.params.kode));
  return p ? res.json(p) : res.status(404).json({ error: "Kode penjual tidak dikenal." });
});

app.get("/api/config", (_, res) => res.json({ demo: DEMO, clientKey: process.env.MIDTRANS_CLIENT_KEY || "", isProduction: isProd }));

// ---------- Akun ----------
// ---------- Verifikasi email ----------
const shaV = (x) => crypto.createHash("sha256").update(String(x)).digest("hex");
const MENIT_BERLAKU = 30;
// Di produksi alamat tautan email selalu dari PUBLIC_URL (diwajibkan config.js), tidak pernah dari header Host
// yang bisa dipalsukan penyerang agar tautan verifikasi mengarah ke situs mereka.
const urlPublik = (req) => (process.env.PUBLIC_URL || (PRODUKSI ? "" : `${req.protocol}://${req.get("host")}`)).replace(/\/$/, "");

// Buat kode 6 angka + tautan, simpan versi hash-nya, lalu kirim ke email pengguna
async function kirimVerifikasi(req, u) {
  const kode = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  const token = crypto.randomBytes(24).toString("base64url");
  const exp = new Date(Date.now() + MENIT_BERLAKU * 6e4).toISOString();
  run(
    "INSERT INTO verifikasi (user_id, kode_hash, token_hash, kedaluwarsa, percobaan, dikirim) VALUES (?,?,?,?,0,?) " +
    "ON CONFLICT(user_id) DO UPDATE SET kode_hash = excluded.kode_hash, token_hash = excluded.token_hash, kedaluwarsa = excluded.kedaluwarsa, percobaan = 0, dikirim = excluded.dikirim",
    u.id, shaV(kode), shaV(token), exp, new Date().toISOString()
  );
  return kirimKodeVerifikasi({ ke: u.email, nama: u.nama, kode, tautan: `${urlPublik(req)}/verifikasi?t=${token}` });
}
const jawabVerifikasi = (u, hasil) => ({ perluVerifikasi: true, email: u.email, ...(hasil?.demo ? { kodeDemo: hasil.demo } : {}) });
const tandaiTerverifikasi = (req, res, u) => {
  run("UPDATE users SET email_terverifikasi = datetime('now') WHERE id = ?", u.id);
  run("DELETE FROM verifikasi WHERE user_id = ?", u.id);
  buatSesi(res, u.id);
  res.json({ user: { nama: u.nama, email: u.email, hp: u.hp } });
};

app.post("/api/auth/daftar", batas("daftar", 8, 15), async (req, res) => {
  const { nama = "", email = "", hp = "", password = "", setuju, izinWali, usia } = req.body || {};
  const n = String(nama).trim();
  const em = String(email).trim().toLowerCase();
  const h = normHp(hp);
  if (n.length < 2 || n.length > 80) return res.status(400).json({ error: "Nama minimal 2 huruf.", field: "nama" });
  if (!emailOk(em)) return res.status(400).json({ error: "Format email belum benar.", field: "email" });
  if (!h) return res.status(400).json({ error: "Nomor HP wajib diisi, contoh 0812xxxxxxx.", field: "hp" });
  if (String(password).length < 8) return res.status(400).json({ error: "Kata sandi minimal 8 karakter.", field: "password" });
  if (String(password).length > PASS_MAKS) return res.status(400).json({ error: `Kata sandi maksimal ${PASS_MAKS} karakter.`, field: "password" });
  if (setuju !== true) return res.status(400).json({ error: "Setujui Syarat & Ketentuan dan Kebijakan Privasi untuk melanjutkan.", field: "setuju" });
  if (usia === "anak" && izinWali !== true) return res.status(400).json({ error: "Pengguna di bawah 18 tahun perlu izin orang tua/wali.", field: "izinWali" });
  const lama = one("SELECT * FROM users WHERE email = ?", em);
  if (lama && lama.email_terverifikasi) return res.status(409).json({ error: "Email sudah terdaftar. Silakan masuk.", field: "email" });
  const hpLain = one("SELECT id FROM users WHERE hp = ?", h);
  if (hpLain && (!lama || hpLain.id !== lama.id)) return res.status(409).json({ error: "Nomor HP sudah terdaftar. Silakan masuk.", field: "hp" });
  const { salt, hash } = await hashPass(String(password));
  let u;
  if (lama) {
    // Pendaftaran ulang untuk email yang belum diverifikasi: perbarui data lalu kirim kode baru
    run("UPDATE users SET nama = ?, hp = ?, pass_hash = ?, salt = ?, setuju_at = datetime('now'), izin_wali = ? WHERE id = ?", n, h, hash, salt, usia === "anak" ? 1 : 0, lama.id);
    u = one("SELECT * FROM users WHERE id = ?", lama.id);
  } else {
    const r = run(
      "INSERT INTO users (nama, email, hp, pass_hash, salt, setuju_at, izin_wali) VALUES (?,?,?,?,?,datetime('now'),?)",
      n, em, h, hash, salt, usia === "anak" ? 1 : 0
    );
    u = one("SELECT * FROM users WHERE id = ?", Number(r.lastInsertRowid));
  }
  try {
    res.status(201).json(jawabVerifikasi(u, await kirimVerifikasi(req, u)));
  } catch (e) {
    console.error("[email] gagal kirim:", e.message);
    res.status(e.status || 502).json({ error: e.status ? e.message : "Email verifikasi gagal dikirim. Periksa alamat email, lalu coba lagi.", field: "email" });
  }
});

// Verifikasi dengan kode 6 angka (dari form) atau token (dari tautan di email).
// Kata sandi WAJIB ikut dikirim dan harus cocok dengan pendaftaran yang diverifikasi. Tanpa ini, penyerang
// bisa mendaftar dengan email korban memakai sandinya sendiri; saat korban memasukkan kode dari emailnya,
// akun itu terverifikasi dengan sandi penyerang (pengambilalihan akun sebelum verifikasi).
const SANDI_TIDAK_COCOK = "Kata sandi tidak cocok dengan pendaftaran ini. Bila kamu tidak merasa mendaftar dengan sandi itu, daftar ulang dengan email yang sama.";
app.post("/api/auth/verifikasi", batas("verifikasi", 20, 15), async (req, res) => {
  const { email = "", kode = "", token = "", password = "" } = req.body || {};
  const sekarang = new Date().toISOString();
  if (token) {
    const v = one("SELECT * FROM verifikasi WHERE token_hash = ?", shaV(token));
    if (!v || v.kedaluwarsa < sekarang) return res.status(400).json({ error: "Tautan verifikasi tidak berlaku atau sudah kedaluwarsa. Minta kode baru." });
    if (v.percobaan >= 5) return res.status(429).json({ error: "Terlalu banyak percobaan. Minta kode baru." });
    const u = one("SELECT * FROM users WHERE id = ?", v.user_id);
    if (!(await cekPass(String(password), u.salt, u.pass_hash))) {
      run("UPDATE verifikasi SET percobaan = percobaan + 1 WHERE user_id = ?", u.id);
      return res.status(400).json({ error: SANDI_TIDAK_COCOK, field: "password" });
    }
    return tandaiTerverifikasi(req, res, u);
  }
  const u = one("SELECT * FROM users WHERE email = ?", String(email).trim().toLowerCase());
  if (u?.email_terverifikasi) return res.status(400).json({ error: "Email ini sudah terverifikasi. Silakan masuk." });
  const v = u && one("SELECT * FROM verifikasi WHERE user_id = ?", u.id);
  if (!v) return res.status(400).json({ error: "Kode tidak ditemukan. Minta kode baru." });
  if (v.kedaluwarsa < sekarang) return res.status(400).json({ error: "Kode sudah kedaluwarsa. Minta kode baru.", field: "kode" });
  if (v.percobaan >= 5) return res.status(429).json({ error: "Terlalu banyak percobaan. Minta kode baru.", field: "kode" });
  if (shaV(String(kode).replace(/\D/g, "")) !== v.kode_hash) {
    run("UPDATE verifikasi SET percobaan = percobaan + 1 WHERE user_id = ?", u.id);
    return res.status(400).json({ error: "Kode salah. Periksa lagi email kamu.", field: "kode" });
  }
  if (!(await cekPass(String(password), u.salt, u.pass_hash))) {
    run("UPDATE verifikasi SET percobaan = percobaan + 1 WHERE user_id = ?", u.id);
    return res.status(400).json({ error: SANDI_TIDAK_COCOK, field: "password" });
  }
  tandaiTerverifikasi(req, res, u);
});

app.post("/api/auth/kirim-ulang", batas("kirim-ulang", 6, 15), async (req, res) => {
  const u = one("SELECT * FROM users WHERE email = ?", String(req.body?.email || "").trim().toLowerCase());
  // Jawaban sama untuk email yang tidak terdaftar, agar daftar pengguna tidak bisa ditebak
  if (!u || u.email_terverifikasi) return res.json({ ok: true });
  const v = one("SELECT dikirim FROM verifikasi WHERE user_id = ?", u.id);
  if (v && Date.now() - Date.parse(v.dikirim) < 60_000) return res.status(429).json({ error: "Tunggu 1 menit sebelum meminta kode baru." });
  try { res.json({ ok: true, ...jawabVerifikasi(u, await kirimVerifikasi(req, u)) }); }
  catch (e) { res.status(e.status || 502).json({ error: e.status ? e.message : "Email gagal dikirim. Coba lagi sebentar." }); }
});

app.post("/api/auth/masuk", batas("masuk", 10, 10, (req) => req.body?.id), async (req, res) => {
  const { id = "", password = "" } = req.body || {};
  const raw = String(id).trim();
  // Ada "@" berarti email; selain itu dicoba sebagai nomor HP
  const u = raw.includes("@") ? one("SELECT * FROM users WHERE email = ?", raw.toLowerCase()) : (normHp(raw) ? one("SELECT * FROM users WHERE hp = ?", normHp(raw)) : null);
  if (!(await cekPassAtauPalsu(String(password), u))) return res.status(401).json({ error: "Email/nomor HP atau kata sandi salah." });
  if (!u.email_terverifikasi) {
    // Password benar tetapi email belum diverifikasi: kirim kode (bila kode lama sudah lewat 1 menit)
    const v = one("SELECT dikirim FROM verifikasi WHERE user_id = ?", u.id);
    let hasil = null;
    if (!v || Date.now() - Date.parse(v.dikirim) >= 60_000) hasil = await kirimVerifikasi(req, u).catch(() => null);
    return res.status(403).json({ error: "Email belum diverifikasi. Masukkan kode yang kami kirim ke email kamu.", ...jawabVerifikasi(u, hasil) });
  }
  buatSesi(res, u.id);
  res.json({ user: { nama: u.nama, email: u.email, hp: u.hp } });
});

app.post("/api/auth/keluar", (req, res) => { hapusSesi(req, res); res.json({ ok: true }); });

app.get("/api/me", (req, res) => res.json({ user: req.user || null }));

app.get("/api/me/pesanan", wajibLogin, async (req, res) => {
  const rows = all("SELECT * FROM orders WHERE user_id = ? ORDER BY dibuat DESC", req.user.id);
  res.json(await Promise.all(rows.map(pesananPublik)));
});

app.get("/api/me/aduan", wajibLogin, (req, res) =>
  res.json(all("SELECT kode, jenis, kategori, pesan, status, balasan, dibuat FROM aduan WHERE user_id = ? ORDER BY dibuat DESC", req.user.id)));

// Hak akses data (UU PDP Pasal 7): unduh semua data pribadi
app.get("/api/me/ekspor", wajibLogin, (req, res) => {
  res.set("Content-Disposition", "attachment; filename=data-saya-genzeez.json");
  res.json({
    akun: one("SELECT nama, email, hp, setuju_at, izin_wali, dibuat FROM users WHERE id = ?", req.user.id),
    pesanan: all("SELECT id, nama_item, qty, total, status, metode, sekolah, dibuat, dibayar FROM orders WHERE user_id = ?", req.user.id),
    aduan: all("SELECT kode, jenis, kategori, pesan, status, dibuat FROM aduan WHERE user_id = ?", req.user.id),
  });
});

// Hak hapus (UU PDP Pasal 8). Catatan transaksi lunas disimpan anonim untuk kewajiban pembukuan.
app.delete("/api/me", wajibLogin, batas("hapus-akun", 5, 15), async (req, res) => {
  const u = one("SELECT * FROM users WHERE id = ?", req.user.id);
  if (!(await cekPass(String(req.body?.password || ""), u.salt, u.pass_hash))) return res.status(401).json({ error: "Kata sandi salah." });
  db.exec("BEGIN");
  try {
    run("DELETE FROM orders WHERE user_id = ? AND status != 'paid'", u.id);
    run("UPDATE orders SET pembeli = '(dihapus)', email = '', hp = '' WHERE user_id = ?", u.id);
    run("UPDATE aduan SET nama = '(dihapus)', email = '', hp = '' WHERE user_id = ?", u.id);
    run("DELETE FROM users WHERE id = ?", u.id);
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
  hapusSesi(req, res);
  res.json({ ok: true });
});

// ---------- Checkout ----------
app.post("/api/checkout", wajibLogin, batas("checkout", 20, 10), async (req, res) => {
  try {
    const { produk, qty, sekolah = "", setuju, asal = "umum", ref = "" } = req.body || {};
    // Object.hasOwn: cegah nama seperti "constructor" atau "__proto__" lolos sebagai produk
    const p = typeof produk === "string" && Object.hasOwn(PRODUK, produk) ? PRODUK[produk] : null;
    if (!p || !Number.isInteger(p.harga) || p.harga <= 0) return res.status(400).json({ error: "Pilihan tidak tersedia." });
    if (p.tersedia === false) return res.status(400).json({ error: "Pendaftaran lomba belum dibuka. Pantau Instagram @genzeezcreativeid untuk pengumumannya." });
    if (setuju !== true) return res.status(400).json({ error: "Setujui Syarat & Ketentuan dan Kebijakan Refund." });
    const as = asal === "sekolah" ? "sekolah" : "umum";
    const sk = String(sekolah).trim().slice(0, 120);
    if ((p.tim || as === "sekolah") && !sk) return res.status(400).json({ error: "Isi nama sekolah.", field: "sekolah" });
    const pj = ref ? one("SELECT id FROM penjual WHERE kode = ? AND aktif = 1", String(ref).slice(0, 40)) : null;
    const jumlah = p.grup === "tiket" ? Math.min(Math.max(parseInt(qty) || 1, 1), MAKS_TIKET) : 1;
    const total = p.harga * jumlah;
    const u = req.user;
    const id = `GZ27-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

    run(
      "INSERT INTO orders (id, user_id, produk, nama_item, pembeli, email, hp, sekolah, asal, penjual_id, qty, harga, total) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, u.id, produk, p.nama, u.nama, u.email, u.hp, as === "sekolah" ? sk : "", as, pj?.id || null, jumlah, p.harga, total
    );

    if (DEMO) return res.json({ orderId: id, demo: true, total });

    let trx;
    try {
      trx = await snap.createTransaction({
      transaction_details: { order_id: id, gross_amount: total },
      item_details: [{ id: produk, price: p.harga, quantity: jumlah, name: `${p.nama} - Student Fest 2027`.slice(0, 50) }],
      customer_details: { first_name: u.nama, email: u.email, phone: u.hp },
      credit_card: { secure: true },
      expiry: { unit: "hours", duration: 24 },
      });
    } catch (e) {
      // Snap gagal dibuat: jangan biarkan pesanan tampil "menunggu bayar" tanpa jalan untuk membayar
      run("UPDATE orders SET status = 'failed' WHERE id = ?", id);
      console.error("[bayar] Gagal membuat transaksi Snap:", e.httpStatusCode || "", e.ApiResponse || e.message);
      const kunci = Number(e.httpStatusCode) === 401;
      return res.status(502).json({ error: kunci ? "Pembayaran belum bisa diproses: kunci Midtrans ditolak. Hubungi panitia." : "Layanan pembayaran sedang tidak bisa dihubungi. Coba lagi sebentar." });
    }
    run("UPDATE orders SET snap_token = ? WHERE id = ?", trx.token, id);
    res.json({ orderId: id, token: trx.token, total });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Gagal membuat transaksi. Coba lagi sebentar." });
  }
});

// Simulasi pembayaran: HANYA aktif di mode demo
app.post("/api/demo/bayar/:id", wajibLogin, (req, res) => {
  if (!DEMO || PRODUKSI) return res.status(404).end();
  const o = one("SELECT * FROM orders WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
  if (!o) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  tandaiLunas(o.id, NAMA_METODE[req.body?.metode] || "Demo");
  res.json({ ok: true });
});

// Lanjutkan pembayaran pesanan yang masih menunggu (token Snap berlaku 24 jam)
app.post("/api/order/:id/bayar", wajibLogin, (req, res) => {
  const o = one("SELECT * FROM orders WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
  if (!o) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  if (o.status !== "pending") return res.status(400).json({ error: "Pesanan ini tidak menunggu pembayaran." });
  if (DEMO) return res.json({ orderId: o.id, demo: true, total: o.total });
  if (!o.snap_token) return res.status(410).json({ error: "Sesi pembayaran sudah berakhir. Silakan buat pesanan baru." });
  res.json({ orderId: o.id, token: o.snap_token, total: o.total });
});

// Webhook Midtrans. Pasang di dashboard Midtrans -> Settings -> Payment -> Notification URL:
//   https://domain-anda/api/notify
const samaHex = (a, b) => {
  const x = Buffer.from(String(a || ""), "utf8"), y = Buffer.from(String(b || ""), "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
app.post("/api/notify", (req, res) => {
  const { order_id, status_code, gross_amount, signature_key, transaction_status, payment_type, fraud_status } = req.body || {};
  const sig = crypto.createHash("sha512").update(String(order_id) + status_code + gross_amount + KEY).digest("hex");
  if (!KEY || !samaHex(sig, signature_key)) return res.status(403).end();
  const o = one("SELECT * FROM orders WHERE id = ?", String(order_id));
  // Pesanan tidak dikenal (mis. tombol "Test notification" di dashboard): jawab 200 agar Midtrans tidak mengulang
  if (!o) return res.status(200).json({ ok: true, catatan: "pesanan tidak dikenal" });
  // Jumlah harus sama dengan yang dihitung server saat checkout
  if (Math.round(Number(gross_amount)) !== o.total) {
    console.warn(`[bayar] Jumlah tidak cocok untuk ${o.id}: Midtrans ${gross_amount}, pesanan ${o.total}`);
    return res.status(400).end();
  }
  if (transaction_status === "settlement" || (transaction_status === "capture" && fraud_status === "accept"))
    tandaiLunas(o.id, NAMA_METODE[payment_type] || payment_type);
  else if (["expire", "cancel", "deny", "failure"].includes(transaction_status))
    run("UPDATE orders SET status = ? WHERE id = ? AND status = 'pending'", transaction_status === "expire" ? "expired" : "failed", o.id);
  // Dana dikembalikan atau ditarik balik: tiket tidak berlaku lagi untuk check-in
  else if (["refund", "partial_refund", "chargeback", "partial_chargeback"].includes(transaction_status))
    run("UPDATE orders SET status = 'refunded' WHERE id = ? AND status = 'paid'", o.id);
  res.status(200).json({ ok: true });
});

app.get("/api/order/:id", wajibLogin, async (req, res) => {
  let o = one("SELECT * FROM orders WHERE id = ? AND user_id = ?", req.params.id, req.user.id);
  if (!o) return res.status(404).json({ error: "Pesanan tidak ditemukan." });
  if (o.status === "pending" && !DEMO) {
    try {
      const s = await snap.transaction.status(o.id);
      if (s.transaction_status === "settlement" || (s.transaction_status === "capture" && s.fraud_status === "accept")) tandaiLunas(o.id, NAMA_METODE[s.payment_type] || s.payment_type);
      else if (["expire", "cancel", "deny", "failure"].includes(s.transaction_status))
        run("UPDATE orders SET status = ? WHERE id = ? AND status = 'pending'", s.transaction_status === "expire" ? "expired" : "failed", o.id);
      o = one("SELECT * FROM orders WHERE id = ?", o.id);
    } catch { /* transaksi belum dibuat di Midtrans */ }
  }
  res.json(await pesananPublik(o));
});

// ---------- Pusat bantuan, aduan, dukungan ----------
const JENIS = ["aduan", "bantuan", "dukungan"];
app.post("/api/aduan", batas("aduan", 5, 30), (req, res) => {
  const b = req.body || {};
  const jenis = JENIS.includes(b.jenis) ? b.jenis : "bantuan";
  const nama = String(b.nama || req.user?.nama || "").trim().slice(0, 80);
  const email = String(b.email || req.user?.email || "").trim();
  const pesan = String(b.pesan || "").trim();
  if (nama.length < 2) return res.status(400).json({ error: "Isi nama Anda.", field: "nama" });
  if (!emailOk(email)) return res.status(400).json({ error: "Isi email yang valid agar kami bisa membalas.", field: "email" });
  if (pesan.length < 15) return res.status(400).json({ error: "Ceritakan masalahnya minimal 15 karakter.", field: "pesan" });
  if (pesan.length > 3000) return res.status(400).json({ error: "Pesan maksimal 3.000 karakter.", field: "pesan" });
  const kode = (jenis === "aduan" ? "ADU-" : jenis === "dukungan" ? "DUK-" : "BNT-") + crypto.randomBytes(3).toString("hex").toUpperCase();
  run(
    "INSERT INTO aduan (kode, user_id, jenis, kategori, nama, email, hp, order_id, pesan) VALUES (?,?,?,?,?,?,?,?,?)",
    kode, req.user?.id || null, jenis, String(b.kategori || "Lainnya").slice(0, 40), nama, email,
    normHp(b.hp || req.user?.hp || "") || "", String(b.order_id || "").slice(0, 30) || null, pesan
  );
  syncAduan(one("SELECT * FROM aduan WHERE kode = ?", kode));
  res.status(201).json({ kode });
});

app.get("/api/aduan/:kode", batas("lacak", 30, 10), (req, res) => {
  const a = one("SELECT kode, jenis, kategori, status, balasan, dibuat, email FROM aduan WHERE kode = ?", String(req.params.kode).toUpperCase());
  if (!a || a.email.toLowerCase() !== String(req.query.email || "").trim().toLowerCase())
    return res.status(404).json({ error: "Tiket tidak ditemukan. Periksa kode dan email." });
  delete a.email;
  res.json(a);
});

// ---------- Pendaftaran bazar ----------
// Tanpa akun dan tanpa pembayaran online: panitia memeriksa dulu, biaya dibayar setelah slot dikonfirmasi.
app.post("/api/bazar", batas("bazar", 5, 30), (req, res) => {
  const b = req.body || {};
  const usaha = String(b.usaha || "").trim().slice(0, 80);
  const pemilik = String(b.pemilik || "").trim().slice(0, 80);
  const hp = normHp(b.hp);
  const email = String(b.email || "").trim();
  const produk = String(b.produk || "").trim();
  const paket = BAZAR.paket; // satu paket, listrik sudah termasuk
  if (usaha.length < 2) return res.status(400).json({ error: "Isi nama usaha atau komunitas.", field: "usaha" });
  if (pemilik.length < 2) return res.status(400).json({ error: "Isi nama penanggung jawab.", field: "pemilik" });
  if (!hp) return res.status(400).json({ error: "Isi nomor WhatsApp yang aktif, contoh 0812xxxxxxx.", field: "hp" });
  if (!emailOk(email)) return res.status(400).json({ error: "Format email belum benar.", field: "email" });
  if (!BAZAR.kategori.includes(b.kategori)) return res.status(400).json({ error: "Pilih kategori jualan.", field: "kategori" });
  if (produk.length < 10) return res.status(400).json({ error: "Ceritakan apa yang dijual, minimal 10 karakter.", field: "produk" });
  if (produk.length > 1000) return res.status(400).json({ error: "Maksimal 1.000 karakter.", field: "produk" });
  if (b.setuju !== true) return res.status(400).json({ error: "Setujui ketentuan bazar untuk melanjutkan.", field: "setuju" });
  const listrik = 1;
  const biaya = paket.harga;
  const kode = "BZR-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  run(
    "INSERT INTO bazar (kode, usaha, pemilik, hp, email, instagram, kategori, paket, listrik, produk, biaya) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    kode, usaha, pemilik, hp, email.toLowerCase(), String(b.instagram || "").trim().replace(/^@/, "").slice(0, 40), b.kategori, paket.nama, listrik, produk, biaya
  );
  syncBazar(one("SELECT * FROM bazar WHERE kode = ?", kode));
  res.status(201).json({ kode, biaya });
});

// ---------- Panel panitia (header x-admin-key) ----------
const samaAman = (a, b) => {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
// Kunci salah 10 kali dari satu IP -> IP itu dikunci 30 menit, dan setiap percobaan dicatat.
const gagalAdmin = new Map();
const cekAdmin = (req, res, next) => {
  const ip = req.ip || "";
  const g = gagalAdmin.get(ip);
  if (g && g.n >= 10 && Date.now() - g.t < 30 * 6e4) return res.status(429).json({ error: "Terlalu banyak kunci salah. Coba lagi dalam 30 menit." });
  if (process.env.ADMIN_KEY && process.env.ADMIN_KEY.length >= 16 && samaAman(req.get("x-admin-key"), process.env.ADMIN_KEY)) {
    gagalAdmin.delete(ip);
    // Catat setiap tindakan yang mengubah data
    if (req.method !== "GET") run("INSERT INTO audit_admin (ip, ua, metode, jalur, ringkas) VALUES (?,?,?,?,?)",
      ip, String(req.get("user-agent") || "").slice(0, 160), req.method, req.originalUrl.slice(0, 200), JSON.stringify(sensor(req.body)).slice(0, 500));
    return next();
  }
  gagalAdmin.set(ip, { n: (g && Date.now() - g.t < 30 * 6e4 ? g.n : 0) + 1, t: Date.now() });
  run("INSERT INTO audit_admin (ip, ua, metode, jalur, ringkas) VALUES (?,?,?,?,?)", ip, String(req.get("user-agent") || "").slice(0, 160), req.method, req.originalUrl.slice(0, 200), "KUNCI SALAH");
  res.status(401).json({ error: "Kunci admin salah atau belum diatur di .env (ADMIN_KEY)." });
};
// Jangan simpan kata sandi di log audit
const sensor = (b) => (b && typeof b === "object" ? Object.fromEntries(Object.entries(b).map(([k, v]) => [k, /pass|sandi|key|secret/i.test(k) ? "***" : v])) : b);
const admin = [batas("admin", 300, 5), cekAdmin];

// Ringkasan untuk dashboard: angka utama + rincian per produk
app.get("/api/admin/ringkasan", admin, (_, res) => {
  const orders = all("SELECT produk, nama_item, qty, total, status, hadir FROM orders");
  const lunas = orders.filter((o) => o.status === "paid");
  const grup = (o) => PRODUK[o.produk]?.grup;
  const perProduk = {};
  for (const o of lunas) {
    const r = (perProduk[o.produk] ||= { produk: o.produk, nama: o.nama_item, grup: grup(o), transaksi: 0, qty: 0, total: 0 });
    r.transaksi++; r.qty += o.qty; r.total += o.total;
  }
  res.json({
    pendapatan: lunas.reduce((n, o) => n + o.total, 0),
    transaksiLunas: lunas.length,
    menungguBayar: orders.filter((o) => o.status === "pending").length,
    tiketTerjual: lunas.filter((o) => grup(o) === "tiket").reduce((n, o) => n + o.qty, 0),
    pendaftarLomba: lunas.filter((o) => grup(o) === "lomba").length,
    sudahMasuk: lunas.filter((o) => o.hadir).length,
    akun: one("SELECT COUNT(*) AS n FROM users").n,
    bazar: one("SELECT COUNT(*) AS n FROM bazar").n,
    bazarMenunggu: one("SELECT COUNT(*) AS n FROM bazar WHERE status = 'menunggu'").n,
    aduanTerbuka: one("SELECT COUNT(*) AS n FROM aduan WHERE status != 'selesai'").n,
    perProduk: Object.values(perProduk).sort((a, b) => b.total - a.total),
    demo: DEMO,
  });
});
// Cek apakah kunci Midtrans benar dan server bisa menjangkau Midtrans.
// Meminta status pesanan yang pasti tidak ada: 404 = kunci diterima, 401 = kunci salah.
app.get("/api/admin/midtrans", admin, async (_, res) => {
  const mode = isProd ? "Production" : "Sandbox";
  if (DEMO) return res.json({ ok: false, mode: "Demo", pesan: "Kunci Midtrans belum diisi di .env. Pembayaran masih simulasi." });
  try {
    await snap.transaction.status("GZ27-CEK-KONEKSI");
    res.json({ ok: true, mode, pesan: "Tersambung." });
  } catch (e) {
    const kode = Number(e.httpStatusCode);
    if (kode === 404) return res.json({ ok: true, mode, pesan: "Tersambung. Kunci diterima Midtrans." });
    if (kode === 401) return res.json({ ok: false, mode, pesan: "Kunci ditolak Midtrans. Periksa MIDTRANS_SERVER_KEY dan MIDTRANS_IS_PRODUCTION." });
    res.json({ ok: false, mode, pesan: kode ? `Midtrans menjawab kode ${kode}.` : "Server tidak bisa menjangkau Midtrans. Periksa koneksi internet server." });
  }
});
app.get("/api/admin/audit", admin, (_, res) => res.json(all("SELECT * FROM audit_admin ORDER BY id DESC LIMIT 500")));
app.get("/api/admin/akun", admin, (_, res) => res.json(all(
  "SELECT u.id, u.nama, u.email, u.hp, u.izin_wali, u.dibuat, u.email_terverifikasi, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS pesanan, (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS belanja FROM users u ORDER BY u.dibuat DESC"
)));
app.get("/api/admin/pesanan", admin, (_, res) => res.json(all(
  "SELECT o.*, p.nama AS penjual_nama FROM orders o LEFT JOIN penjual p ON p.id = o.penjual_id ORDER BY o.dibuat DESC"
)));

// ---------- Penjual tiket (dikelola panitia) ----------
const RINGKAS_PENJUAL = `SELECT p.id, p.nama, p.username, p.kode, p.aktif, p.dibuat,
  (SELECT COUNT(*) FROM orders o WHERE o.penjual_id = p.id AND o.status = 'paid') AS lunas,
  (SELECT COUNT(*) FROM orders o WHERE o.penjual_id = p.id AND o.status = 'pending') AS menunggu,
  (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.penjual_id = p.id AND o.status = 'paid') AS pendapatan
  FROM penjual p`;
app.get("/api/admin/penjual", admin, (_, res) => res.json(all(RINGKAS_PENJUAL + " ORDER BY p.dibuat DESC")));
const slug = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
app.post("/api/admin/penjual", admin, async (req, res) => {
  const nama = String(req.body?.nama || "").trim().slice(0, 80);
  const username = slug(req.body?.username || nama).replace(/-/g, "");
  const kode = slug(req.body?.kode || nama);
  const pw = String(req.body?.password || "");
  if (nama.length < 2) return res.status(400).json({ error: "Isi nama penjual." });
  if (username.length < 3) return res.status(400).json({ error: "Username minimal 3 huruf atau angka." });
  if (kode.length < 3) return res.status(400).json({ error: "Kode tautan minimal 3 huruf atau angka." });
  if (pw.length < 8) return res.status(400).json({ error: "Kata sandi penjual minimal 8 karakter." });
  if (one("SELECT 1 FROM penjual WHERE username = ? OR kode = ?", username, kode)) return res.status(409).json({ error: "Username atau kode tautan sudah dipakai penjual lain." });
  if (pw.length > PASS_MAKS) return res.status(400).json({ error: `Kata sandi maksimal ${PASS_MAKS} karakter.` });
  const { salt, hash } = await hashPass(pw);
  run("INSERT INTO penjual (nama, username, kode, salt, pass_hash) VALUES (?,?,?,?,?)", nama, username, kode, salt, hash);
  res.status(201).json({ ok: true, username, kode });
});
app.patch("/api/admin/penjual/:id", admin, async (req, res) => {
  const p = one("SELECT * FROM penjual WHERE id = ?", Number(req.params.id));
  if (!p) return res.status(404).json({ error: "Penjual tidak ditemukan." });
  if (typeof req.body?.aktif === "boolean") {
    run("UPDATE penjual SET aktif = ? WHERE id = ?", req.body.aktif ? 1 : 0, p.id);
    if (!req.body.aktif) run("DELETE FROM sesi_penjual WHERE penjual_id = ?", p.id);
  }
  if (req.body?.password) {
    const pwBaru = String(req.body.password);
    if (pwBaru.length < 8 || pwBaru.length > PASS_MAKS) return res.status(400).json({ error: `Kata sandi 8 sampai ${PASS_MAKS} karakter.` });
    const { salt, hash } = await hashPass(pwBaru);
    run("UPDATE penjual SET salt = ?, pass_hash = ? WHERE id = ?", salt, hash, p.id);
    run("DELETE FROM sesi_penjual WHERE penjual_id = ?", p.id);
  }
  res.json({ ok: true });
});
app.get("/api/admin/bazar", admin, (_, res) => res.json(all("SELECT * FROM bazar ORDER BY dibuat DESC")));
app.patch("/api/admin/bazar/:kode", admin, (req, res) => {
  if (!["menunggu", "diterima", "ditolak"].includes(req.body?.status)) return res.status(400).json({ error: "Status tidak dikenal" });
  run("UPDATE bazar SET status = ? WHERE kode = ?", req.body.status, req.params.kode);
  res.json({ ok: true });
});
app.get("/api/admin/aduan", admin, (_, res) => res.json(all("SELECT * FROM aduan ORDER BY dibuat DESC")));
app.patch("/api/admin/aduan/:kode", admin, (req, res) => {
  const { status, balasan } = req.body || {};
  if (status && !["diterima", "diproses", "selesai"].includes(status)) return res.status(400).json({ error: "Status tidak dikenal" });
  run("UPDATE aduan SET status = COALESCE(?, status), balasan = COALESCE(?, balasan) WHERE kode = ?", status || null, balasan ? String(balasan).slice(0, 3000) : null, String(req.params.kode));
  res.json({ ok: true });
});
app.post("/api/admin/checkin", admin, (req, res) => {
  const k = String(req.body?.orderId || req.body?.kode || "").trim();
  const o = one("SELECT * FROM orders WHERE id = ? OR kode_tiket = ?", k, k.toUpperCase());
  if (!o || o.status !== "paid") return res.status(404).json({ error: "Tiket tidak valid / belum lunas" });
  if (o.hadir) return res.status(409).json({ error: "Tiket sudah dipakai", pada: o.hadir });
  const r = run("UPDATE orders SET hadir = datetime('now') WHERE id = ? AND hadir IS NULL", o.id);
  if (!r.changes) return res.status(409).json({ error: "Tiket sudah dipakai" });
  res.json({ ok: true, pembeli: o.pembeli, item: o.nama_item, qty: o.qty });
});

// ---------- Akun penjual tiket ----------
const COOKIE_PJ = "gz_penjual";
const shaHex = (x) => crypto.createHash("sha256").update(x).digest("hex");
const cookiePj = (req) => parseCookies(req.headers.cookie)[COOKIE_PJ] || null;
const wajibPenjual = (req, res, next) => {
  const t = cookiePj(req);
  const p = t && one(
    "SELECT p.id, p.nama, p.username, p.kode FROM sesi_penjual s JOIN penjual p ON p.id = s.penjual_id WHERE s.token_hash = ? AND s.kedaluwarsa > ? AND p.aktif = 1",
    shaHex(t), new Date().toISOString()
  );
  if (!p) return res.status(401).json({ error: "Silakan masuk sebagai penjual." });
  req.penjual = p;
  next();
};
app.post("/api/penjual/masuk", batas("penjual", 10, 15, (req) => req.body?.username), async (req, res) => {
  const p = one("SELECT * FROM penjual WHERE username = ?", String(req.body?.username || "").trim());
  if (!(await cekPassAtauPalsu(String(req.body?.password || ""), p)) || !p.aktif)
    return res.status(401).json({ error: "Username atau kata sandi salah." });
  const token = crypto.randomBytes(32).toString("base64url");
  const exp = new Date(Date.now() + 7 * 864e5);
  run("INSERT INTO sesi_penjual (token_hash, penjual_id, kedaluwarsa) VALUES (?,?,?)", shaHex(token), p.id, exp.toISOString());
  run("DELETE FROM sesi_penjual WHERE kedaluwarsa < ?", new Date().toISOString());
  res.cookie(COOKIE_PJ, token, { httpOnly: true, sameSite: "lax", secure: PRODUKSI, expires: exp, path: "/" });
  res.json({ ok: true });
});
app.post("/api/penjual/keluar", (req, res) => {
  const t = cookiePj(req);
  if (t) run("DELETE FROM sesi_penjual WHERE token_hash = ?", shaHex(t));
  res.clearCookie(COOKIE_PJ, { path: "/" });
  res.json({ ok: true });
});
// Data untuk dashboard penjual: hanya pesanan dari tautannya sendiri, dan hanya data yang perlu
// (nama, asal, status, kode). Email dan nomor HP pembeli tidak dibagikan ke penjual.
app.get("/api/penjual/saya", wajibPenjual, (req, res) => {
  const rows = all(
    "SELECT id, nama_item, produk, pembeli, asal, sekolah, qty, total, status, kode_tiket, urutan, dibuat, dibayar FROM orders WHERE penjual_id = ? ORDER BY dibuat DESC",
    req.penjual.id
  );
  const lunas = rows.filter((o) => o.status === "paid");
  res.json({
    penjual: req.penjual,
    ringkasan: {
      lunas: lunas.length, menunggu: rows.filter((o) => o.status === "pending").length,
      pendapatan: lunas.reduce((n, o) => n + o.total, 0),
      sekolah: lunas.filter((o) => o.asal === "sekolah").length, umum: lunas.filter((o) => o.asal !== "sekolah").length,
    },
    pesanan: rows.map((o) => ({ ...o, bonus: o.produk === "funrun" && o.urutan && o.urutan <= PARTYRUN_BONUS })),
    pada: new Date().toISOString(),
  });
});

app.use("/api", (_, res) => res.status(404).json({ error: "Tidak ditemukan" }));
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Format data tidak valid." });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "Data terlalu besar." });
  console.error(err);
  res.status(500).json({ error: "Terjadi kesalahan di server." });
});

// ---------- Produksi: sajikan hasil build ----------
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: "7d", index: false }));
  app.get("*", (_, res) => res.sendFile(path.join(dist, "index.html")));
}

mulaiAntrianUlang();
// Dev: API_PORT (dipakai proxy Vite). Produksi/hosting: PORT dari penyedia hosting.
const PORT = process.env.API_PORT || process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API siap di :${PORT}${DEMO ? " (mode demo)" : ""}`));
