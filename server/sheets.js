// Mengirim setiap pembayaran lunas (dan aduan baru) ke Google Sheets lewat Apps Script Web App.
// Lihat apps-script/Code.gs dan README untuk cara memasang.
import { all, one, run } from "./db.js";

const URL_SHEETS = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
const RAHASIA = process.env.GOOGLE_SHEETS_SECRET || "";

async function kirim(tipe, data) {
  if (!URL_SHEETS) return false;
  try {
    const r = await fetch(URL_SHEETS, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: RAHASIA, tipe, data }),
      redirect: "follow",
    });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.ok === true;
  } catch (e) {
    console.warn("[sheets] gagal kirim:", e.message);
    return false;
  }
}

const barisPesanan = (o) => ({
  kode_tiket: o.kode_tiket || "", order_id: o.id, waktu_bayar: o.dibayar, item: o.nama_item, qty: o.qty, total: o.total,
  metode: o.metode || "", pembeli: o.pembeli, email: o.email, hp: o.hp,
  asal: o.asal === "sekolah" ? "Sekolah" : "Umum", sekolah: o.sekolah,
  penjual: o.penjual_nama || "Langsung (tanpa penjual)",
  urutan: o.urutan || "", bonus: o.produk === "funrun" && o.urutan && o.urutan <= 50 ? "Sertifikat + medali" : "",
  status: o.status,
});

export async function syncPesanan(o) {
  const pj = o.penjual_id ? one("SELECT nama FROM penjual WHERE id = ?", o.penjual_id) : null;
  if (await kirim("pembayaran", barisPesanan({ ...o, penjual_nama: pj?.nama }))) run("UPDATE orders SET sync_sheets = datetime('now') WHERE id = ?", o.id);
}

export async function syncAduan(a) {
  const ok = await kirim("aduan", { kode: a.kode, waktu: a.dibuat, jenis: a.jenis, kategori: a.kategori, nama: a.nama, email: a.email, hp: a.hp, order_id: a.order_id || "", pesan: a.pesan });
  if (ok) run("UPDATE aduan SET sync_sheets = datetime('now') WHERE kode = ?", a.kode);
}

export async function syncBazar(b) {
  const ok = await kirim("bazar", { kode: b.kode, waktu: b.dibuat, usaha: b.usaha, pemilik: b.pemilik, hp: b.hp, email: b.email, instagram: b.instagram, kategori: b.kategori, paket: b.paket, listrik: b.listrik ? "Ya" : "Tidak", biaya: b.biaya, produk: b.produk, status: b.status });
  if (ok) run("UPDATE bazar SET sync_sheets = datetime('now') WHERE kode = ?", b.kode);
}

// Kirim ulang yang sempat gagal (mis. koneksi putus) setiap menit
export function mulaiAntrianUlang() {
  if (!URL_SHEETS) return console.log("[sheets] GOOGLE_SHEETS_WEBHOOK_URL belum diisi, sinkronisasi nonaktif.");
  setInterval(async () => {
    for (const o of all("SELECT * FROM orders WHERE status = 'paid' AND sync_sheets IS NULL LIMIT 20")) await syncPesanan(o);
    for (const a of all("SELECT * FROM aduan WHERE sync_sheets IS NULL LIMIT 20")) await syncAduan(a);
    for (const b of all("SELECT * FROM bazar WHERE sync_sheets IS NULL LIMIT 20")) await syncBazar(b);
  }, 60_000).unref();
}
