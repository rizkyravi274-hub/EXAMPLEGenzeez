// Pengiriman email (kode verifikasi akun) lewat SMTP. Isi pengaturan SMTP di .env.
// Tanpa SMTP: di mode pengembangan kode dicetak ke log server dan ditampilkan di layar
// agar alur bisa diuji; di produksi pendaftaran ditolak sampai SMTP diisi.
import nodemailer from "nodemailer";

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
export const EMAIL_SIAP = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);
const isProd = process.env.NODE_ENV === "production";

const kurir = EMAIL_SIAP
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      // Server SMTP lambat atau macet tidak boleh menahan permintaan pendaftaran selamanya
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
      requireTLS: Number(SMTP_PORT) !== 465,
    })
  : null;

if (!EMAIL_SIAP) console.log(`[email] SMTP belum diisi. ${isProd ? "Pendaftaran akun DITOLAK sampai SMTP diisi." : "Mode pengembangan: kode verifikasi dicetak di log ini dan ditampilkan di layar."}`);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Mengembalikan { terkirim: true } bila email terkirim, { demo: kode } di mode pengembangan tanpa SMTP.
export async function kirimKodeVerifikasi({ ke, nama, kode, tautan }) {
  if (!EMAIL_SIAP) {
    if (isProd) throw Object.assign(new Error("Email verifikasi belum bisa dikirim. Hubungi panitia."), { status: 503 });
    console.log(`[email] (demo) kode verifikasi untuk ${ke}: ${kode}  tautan: ${tautan}`);
    return { demo: kode };
  }
  await kurir.sendMail({
    from: EMAIL_FROM || SMTP_USER,
    to: ke,
    subject: `${kode} adalah kode verifikasi Student Fest 2027`,
    text: `Halo ${nama},\n\nKode verifikasi akun Student Fest 2027 kamu: ${kode}\n\nAtau buka tautan ini untuk langsung memverifikasi:\n${tautan}\n\nKode dan tautan berlaku 30 menit. Abaikan email ini bila kamu tidak mendaftar.\n\nPanitia Student Fest & Bengkulu Culture 2027`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#17124a">
      <h2 style="margin:0 0 12px">Verifikasi email kamu</h2>
      <p>Halo ${esc(nama)}, masukkan kode ini di halaman pendaftaran:</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:16px 0">${kode}</p>
      <p>Atau tekan tombol ini untuk langsung memverifikasi:</p>
      <p><a href="${esc(tautan)}" style="display:inline-block;background:#c2352e;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">Verifikasi email</a></p>
      <p style="color:#55506f;font-size:13px">Kode dan tautan berlaku 30 menit. Abaikan email ini bila kamu tidak mendaftar.</p>
    </div>`,
  });
  return { terkirim: true };
}
