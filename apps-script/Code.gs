/**
 * Google Apps Script: penerima data dari server GenzeezCreativeID.
 * Setiap pembayaran LUNAS -> 1 baris baru di sheet "Pembayaran".
 * Setiap aduan/bantuan baru -> 1 baris baru di sheet "Aduan".
 * Setiap pendaftaran bazar -> 1 baris baru di sheet "Bazar".
 *
 * Cara pasang (5 menit):
 * 1. Buat Google Sheets baru -> Extensions -> Apps Script.
 * 2. Tempel seluruh isi file ini, ganti RAHASIA di bawah dengan teks acak panjang.
 * 3. Deploy -> New deployment -> Type: Web app
 *      Execute as: Me   |   Who has access: Anyone
 * 4. Salin URL Web App ke .env:
 *      GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/xxxx/exec
 *      GOOGLE_SHEETS_SECRET=<sama dengan RAHASIA>
 * 5. Restart server. Setiap edit script ini, lakukan Deploy -> Manage deployments -> Edit -> New version.
 */
const RAHASIA = "GANTI-DENGAN-TEKS-ACAK-PANJANG";

const KOLOM = {
  Pembayaran: ["kode_tiket", "order_id", "waktu_bayar", "item", "qty", "total", "metode", "pembeli", "email", "hp", "asal", "sekolah", "penjual", "urutan", "bonus", "status"],
  Aduan: ["kode", "waktu", "jenis", "kategori", "nama", "email", "hp", "order_id", "pesan"],
  Bazar: ["kode", "waktu", "usaha", "pemilik", "hp", "email", "instagram", "kategori", "paket", "listrik", "biaya", "produk", "status"],
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== RAHASIA) return json({ ok: false, error: "secret salah" });
    const nama = body.tipe === "aduan" ? "Aduan" : body.tipe === "bazar" ? "Bazar" : "Pembayaran";
    const sheet = ambilSheet(nama);
    const d = body.data || {};
    // Cegah baris ganda bila server mengirim ulang
    const kunci = String(d[KOLOM[nama][0]]);
    const ada = sheet.getLastRow() > 1 && sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues().some((r) => String(r[0]) === kunci);
    if (!ada) sheet.appendRow(KOLOM[nama].map((k) => aman(d[k])));
    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

// Teks dari pengguna yang diawali = + - @ diberi tanda petik agar tidak dijalankan sebagai rumus.
function aman(v) {
  if (v === undefined || v === null) return "";
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function ambilSheet(nama) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.appendRow(KOLOM[nama]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, KOLOM[nama].length).setFontWeight("bold");
  }
  return sh;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
