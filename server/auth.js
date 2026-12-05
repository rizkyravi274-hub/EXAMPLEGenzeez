import crypto from "crypto";
import { one, run } from "./db.js";

const COOKIE = "gz_sesi";
const HARI = 30;
const isProd = process.env.NODE_ENV === "production";

// Kata sandi di-hash dengan scrypt secara asinkron, supaya banyak percobaan login sekaligus
// tidak membekukan server (scrypt sinkron memblokir semua permintaan lain).
export const PASS_MAKS = 128; // kata sandi sangat panjang dipakai untuk membebani CPU
const scrypt = (pass, salt) => new Promise((ok, gagal) =>
  crypto.scrypt(String(pass).slice(0, PASS_MAKS), salt, 64, (e, k) => (e ? gagal(e) : ok(k.toString("hex")))));

export const hashPass = async (pass, salt = crypto.randomBytes(16).toString("hex")) => ({ salt, hash: await scrypt(pass, salt) });

export const cekPass = async (pass, salt, hash) => {
  const a = Buffer.from(await scrypt(pass, salt));
  const b = Buffer.from(String(hash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Dipakai saat akun tidak ditemukan, supaya waktu jawab sama dan keberadaan akun tidak bisa ditebak dari lamanya respons
const SALT_PALSU = crypto.randomBytes(16).toString("hex");
const HASH_PALSU = crypto.scryptSync("tidak-ada", SALT_PALSU, 64).toString("hex");
export const cekPassAtauPalsu = async (pass, akun) =>
  akun ? cekPass(pass, akun.salt, akun.pass_hash) : (await cekPass(pass, SALT_PALSU, HASH_PALSU), false);

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

// Normalisasi nomor HP Indonesia ke format 62xxxxxxxxxx
export const normHp = (raw = "") => {
  let d = String(raw).replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return /^628\d{7,11}$/.test(d) ? d : null;
};

export const emailOk = (e = "") => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;

// Cookie rusak (mis. "%E0") tidak boleh membuat server error 500
const dekode = (x) => { try { return decodeURIComponent(x); } catch { return null; } };
export const parseCookies = (h = "") => {
  const hasil = {};
  for (const c of String(h).split(";")) {
    const i = c.indexOf("=");
    if (i < 1) continue;
    const k = c.slice(0, i).trim(), v = dekode(c.slice(i + 1).trim());
    if (k && v !== null && !(k in hasil)) hasil[k] = v;
  }
  return hasil;
};

export function buatSesi(res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const exp = new Date(Date.now() + HARI * 864e5);
  run("INSERT INTO sessions (token_hash, user_id, kedaluwarsa) VALUES (?,?,?)", sha(token), userId, exp.toISOString());
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: isProd, expires: exp, path: "/" });
}

export function hapusSesi(req, res) {
  const t = parseCookies(req.headers.cookie)[COOKIE];
  if (t) run("DELETE FROM sessions WHERE token_hash = ?", sha(t));
  res.clearCookie(COOKIE, { path: "/" });
}

// Menempelkan req.user bila sesi valid
export function sesi(req, _res, next) {
  const t = parseCookies(req.headers.cookie)[COOKIE];
  if (t) {
    const s = one(
      "SELECT u.id, u.nama, u.email, u.hp, u.dibuat FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.kedaluwarsa > ?",
      sha(t), new Date().toISOString()
    );
    if (s) req.user = { ...s };
  }
  next();
}

export const wajibLogin = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: "Silakan masuk atau daftar akun terlebih dahulu." });

// Pembatas percobaan per IP + kunci. Catatan lama dibersihkan berkala agar memori tidak terus membengkak.
// req.ip hanya bisa dipercaya bila TRUST_PROXY diatur sesuai hosting (lihat server.js).
const hits = new Map();
export const batas = (kunci, maks, menit, olehAkun) => (req, res, next) => {
  const kunciList = [kunci + ":ip:" + (req.ip || "")];
  // batas tambahan per akun yang dicoba, supaya menebak sandi satu akun dari banyak IP tetap dibatasi
  const akun = olehAkun && olehAkun(req);
  if (akun) kunciList.push(kunci + ":akun:" + String(akun).toLowerCase().slice(0, 120));
  const now = Date.now(), jendela = menit * 6e4;
  for (const k of kunciList) {
    const arr = (hits.get(k) || []).filter((t) => now - t < jendela);
    if (arr.length >= maks) {
      res.set("Retry-After", String(Math.ceil((arr[0] + jendela - now) / 1000)));
      return res.status(429).json({ error: `Terlalu banyak percobaan. Coba lagi dalam ${menit} menit.` });
    }
    arr.push(now);
    hits.set(k, arr);
  }
  next();
};
setInterval(() => {
  const now = Date.now();
  for (const [k, arr] of hits) if (!arr.length || now - arr[arr.length - 1] > 60 * 6e4) hits.delete(k);
  run("DELETE FROM sessions WHERE kedaluwarsa < ?", new Date().toISOString());
}, 5 * 6e4).unref();
