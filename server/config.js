// Pemeriksaan konfigurasi saat server mulai.
// Di produksi (NODE_ENV=production) server MENOLAK jalan bila ada pengaturan yang membuatnya tidak aman,
// misalnya mode demo pembayaran (siapa pun bisa "melunasi" tiket tanpa bayar) atau kunci admin pendek.
const env = process.env;
export const PRODUKSI = env.NODE_ENV === "production";

const kosong = (v) => !v || /x{4,}|ganti-dengan|alamat-email-anda/i.test(v);

export function periksaKonfigurasi() {
  const salah = [];
  const peringatan = [];
  if (PRODUKSI) {
    if (kosong(env.MIDTRANS_SERVER_KEY) || kosong(env.MIDTRANS_CLIENT_KEY))
      salah.push("MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY wajib diisi. Tanpa itu pembayaran berjalan dalam mode demo dan tiket bisa didapat tanpa bayar.");
    if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 32 || kosong(env.ADMIN_KEY))
      salah.push("ADMIN_KEY wajib diisi minimal 32 karakter acak. Buat dengan: node -e \"console.log(require('crypto').randomBytes(32).toString('base64url'))\"");
    // http hanya diizinkan untuk uji produksi di komputer sendiri (localhost)
    if (!/^https:\/\/[^/]+/.test(env.PUBLIC_URL || "") && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(env.PUBLIC_URL || ""))
      salah.push("PUBLIC_URL wajib diisi dengan alamat https situs, mis. https://studentfest.id (dipakai untuk tautan di email).");
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS)
      salah.push("SMTP_HOST, SMTP_USER, dan SMTP_PASS wajib diisi agar email verifikasi terkirim.");
    if (env.GOOGLE_SHEETS_WEBHOOK_URL && (env.GOOGLE_SHEETS_SECRET || "").length < 24)
      salah.push("GOOGLE_SHEETS_SECRET minimal 24 karakter bila GOOGLE_SHEETS_WEBHOOK_URL diisi.");
    if (env.TRUST_PROXY === undefined)
      peringatan.push("TRUST_PROXY belum diatur. Isi 1 bila server berada di belakang satu reverse proxy (Nginx, Cloudflare, hosting), 0 bila tidak.");
  }
  for (const p of peringatan) console.warn("[konfigurasi] " + p);
  if (salah.length) {
    console.error("\n[konfigurasi] Server tidak dijalankan karena pengaturan produksi belum aman:\n" + salah.map((s) => "  - " + s).join("\n") + "\n");
    process.exit(1);
  }
}
