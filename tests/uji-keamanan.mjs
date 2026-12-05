// Uji keamanan backend. Jalankan saat server dev hidup (API :4000, ADMIN_KEY=kunci-uji-panitia-2027).
const API = (process.env.API_URL || "http://127.0.0.1:4000") + "/api";
let lulus = 0, gagal = 0;
const cek = (nama, ok, info = "") => { ok ? lulus++ : gagal++; console.log(`${ok ? "LULUS" : "GAGAL"}  ${nama}${info ? "  (" + info + ")" : ""}`); };
const req = async (jalur, { method = "GET", body, headers = {}, raw } = {}) => {
  const r = await fetch(API + jalur, { method, headers: { ...(body || raw ? { "Content-Type": "application/json" } : {}), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({}));
  return { s: r.status, j, h: r.headers, c: r.headers.get("set-cookie") };
};
const acak = () => Math.random().toString(36).slice(2, 8);

// 1. Cookie rusak tidak membuat 500
let r = await req("/me", { headers: { cookie: "gz_sesi=%E0%A4%A; lain=%" } });
cek("Cookie rusak dijawab normal, bukan 500", r.s === 200, "status " + r.s);

// 2. CSRF: POST dari situs lain ditolak
r = await req("/aduan", { method: "POST", headers: { origin: "https://situs-jahat.example" }, body: { nama: "x" } });
cek("POST dari origin asing ditolak", r.s === 403, "status " + r.s);

// 3. JSON rusak -> 400, terlalu besar -> 413
r = await req("/auth/masuk", { method: "POST", raw: "{rusak" });
cek("JSON rusak dijawab 400", r.s === 400, "status " + r.s);
r = await req("/auth/masuk", { method: "POST", raw: JSON.stringify({ x: "a".repeat(60_000) }) });
cek("Body > 50kb dijawab 413", r.s === 413, "status " + r.s);

// 4. Header keamanan + no-store di API
r = await req("/me");
cek("Header nosniff dan no-store ada", r.h.get("x-content-type-options") === "nosniff" && r.h.get("cache-control") === "no-store");
cek("X-Powered-By disembunyikan", !r.h.get("x-powered-by"));

// 5. Pengambilalihan akun sebelum verifikasi
const em = `korban-${acak()}@contoh.id`, hp = "0812" + String(Math.floor(1e7 + Math.random() * 8e7));
r = await req("/auth/daftar", { method: "POST", body: { nama: "Korban", email: em, hp, password: "sandi-korban-123", setuju: true } });
const kode = r.j.kodeDemo;
cek("Daftar akun mengirim kode", r.s === 201 && /^\d{6}$/.test(kode || ""), "status " + r.s);
r = await req("/auth/verifikasi", { method: "POST", body: { email: em, kode, password: "sandi-penyerang" } });
cek("Kode benar + sandi lain DITOLAK", r.s === 400 && r.j.field === "password", "status " + r.s);
r = await req("/auth/verifikasi", { method: "POST", body: { email: em, kode, password: "sandi-korban-123" } });
cek("Kode benar + sandi pendaftar diterima", r.s === 200 && !!r.c, "status " + r.s);
const sesi = (r.c || "").split(";")[0];

// 6. Sandi terlalu panjang ditolak (beban CPU)
r = await req("/auth/daftar", { method: "POST", body: { nama: "Panjang", email: `p-${acak()}@contoh.id`, hp: "0813" + String(Math.floor(1e7 + Math.random() * 8e7)), password: "a".repeat(5000), setuju: true } });
cek("Sandi 5.000 karakter ditolak", r.s === 400 && r.j.field === "password", "status " + r.s);

// 7. Produk palsu lewat prototipe ditolak
for (const produk of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
  r = await req("/checkout", { method: "POST", headers: { cookie: sesi }, body: { produk, qty: 1, setuju: true } });
  cek(`Checkout produk "${produk}" ditolak`, r.s === 400, "status " + r.s);
}
r = await req("/checkout", { method: "POST", headers: { cookie: sesi }, body: { produk: "funrun", qty: 1, setuju: true } });
cek("Checkout produk sah tetap jalan", r.s === 200 && r.j.orderId, "status " + r.s);
const orderId = r.j.orderId;

// 8. IDOR: akun lain tidak bisa melihat atau melunasi pesanan ini
const em2 = `lain-${acak()}@contoh.id`;
r = await req("/auth/daftar", { method: "POST", body: { nama: "Lain", email: em2, hp: "0815" + String(Math.floor(1e7 + Math.random() * 8e7)), password: "sandi-lain-123", setuju: true } });
r = await req("/auth/verifikasi", { method: "POST", body: { email: em2, kode: r.j.kodeDemo, password: "sandi-lain-123" } });
const sesi2 = (r.c || "").split(";")[0];
r = await req("/order/" + orderId, { headers: { cookie: sesi2 } });
cek("Pesanan orang lain tidak bisa dibuka", r.s === 404, "status " + r.s);
r = await req("/demo/bayar/" + orderId, { method: "POST", headers: { cookie: sesi2 }, body: {} });
cek("Pesanan orang lain tidak bisa dilunasi", r.s === 404, "status " + r.s);

// 9. Webhook tanpa tanda tangan sah ditolak
r = await req("/notify", { method: "POST", body: { order_id: orderId, status_code: "200", gross_amount: "100000.00", signature_key: "palsu", transaction_status: "settlement" } });
cek("Webhook dengan tanda tangan palsu ditolak", r.s === 403, "status " + r.s);
r = await req("/order/" + orderId, { headers: { cookie: sesi } });
cek("Pesanan tetap belum lunas setelah webhook palsu", r.j.status === "pending", r.j.status);

// 10. Pembatas login per akun tidak bisa dilewati dengan memalsukan X-Forwarded-For
let terakhir = 0;
for (let i = 0; i < 12; i++) {
  r = await req("/auth/masuk", { method: "POST", headers: { "x-forwarded-for": `10.0.${i}.${i}` }, body: { id: em, password: "salah-" + i } });
  terakhir = r.s;
}
cek("Tebak sandi berulang dengan IP palsu tetap kena batas", terakhir === 429, "status terakhir " + terakhir);

// 11. Panel admin: kunci salah dikunci setelah 10 kali, dan dicatat
for (let i = 0; i < 11; i++) r = await req("/admin/ringkasan", { headers: { "x-admin-key": "tebakan-salah-" + i } });
cek("Kunci admin salah berulang dikunci", r.s === 429, "status " + r.s);

// 12. Admin tidak bisa diakses tanpa kunci
r = await req("/admin/pesanan");
cek("Data admin tertutup tanpa kunci", r.s === 401 || r.s === 429, "status " + r.s);

// 13. Penjual: data pembeli tanpa email/HP
// (hanya pemeriksaan bentuk respons bila tidak login)
r = await req("/penjual/saya");
cek("Dashboard penjual tertutup tanpa login", r.s === 401, "status " + r.s);

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
