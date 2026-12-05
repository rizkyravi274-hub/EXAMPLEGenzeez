// Database SQLite memakai modul bawaan Node (node:sqlite), tanpa dependensi native.
import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Folder data/ di akar proyek (di luar server/ agar mode --watch tidak restart terus)
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
fs.mkdirSync(dir, { recursive: true });

export const db = new DatabaseSync(process.env.DB_PATH || path.join(dir, "genzeez.db"));
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hp TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  setuju_at TEXT NOT NULL,          -- waktu persetujuan S&K + Kebijakan Privasi
  izin_wali INTEGER NOT NULL DEFAULT 0, -- 1 = pengguna <18 th menyatakan ada izin orang tua/wali
  dibuat TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kedaluwarsa TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  produk TEXT NOT NULL,
  nama_item TEXT NOT NULL,
  pembeli TEXT NOT NULL,
  email TEXT NOT NULL,
  hp TEXT NOT NULL,
  sekolah TEXT NOT NULL DEFAULT '',
  qty INTEGER NOT NULL,
  harga INTEGER NOT NULL,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | paid | expired | failed
  metode TEXT,
  dibuat TEXT NOT NULL DEFAULT (datetime('now')),
  dibayar TEXT,
  hadir TEXT,
  sync_sheets TEXT                         -- waktu berhasil dikirim ke Google Sheets
);
CREATE INDEX IF NOT EXISTS orders_user ON orders(user_id);

CREATE TABLE IF NOT EXISTS aduan (
  kode TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  jenis TEXT NOT NULL,       -- aduan | bantuan | dukungan
  kategori TEXT NOT NULL,
  nama TEXT NOT NULL,
  email TEXT NOT NULL,
  hp TEXT NOT NULL DEFAULT '',
  order_id TEXT,
  pesan TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'diterima', -- diterima | diproses | selesai
  balasan TEXT,
  dibuat TEXT NOT NULL DEFAULT (datetime('now')),
  sync_sheets TEXT
);

CREATE TABLE IF NOT EXISTS bazar (
  kode TEXT PRIMARY KEY,
  usaha TEXT NOT NULL,
  pemilik TEXT NOT NULL,
  hp TEXT NOT NULL,
  email TEXT NOT NULL,
  instagram TEXT NOT NULL DEFAULT '',
  kategori TEXT NOT NULL,
  paket TEXT NOT NULL,
  listrik INTEGER NOT NULL DEFAULT 0,
  produk TEXT NOT NULL,
  biaya INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu', -- menunggu | diterima | ditolak
  dibuat TEXT NOT NULL DEFAULT (datetime('now')),
  sync_sheets TEXT
);
`);

export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

// Migrasi kecil: token Snap disimpan agar pembeli bisa melanjutkan pembayaran yang tertunda.
// ALTER gagal bila kolom sudah ada; itu wajar dan diabaikan.
try { db.exec("ALTER TABLE orders ADD COLUMN snap_token TEXT"); } catch { /* kolom sudah ada */ }

// Penjual tiket: akun khusus yang membagikan tautan ?ref=KODE. Pesanan dari tautan itu tercatat atas namanya.
db.exec(`
CREATE TABLE IF NOT EXISTS penjual (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  kode TEXT NOT NULL UNIQUE COLLATE NOCASE,
  salt TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  aktif INTEGER NOT NULL DEFAULT 1,
  dibuat TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sesi_penjual (
  token_hash TEXT PRIMARY KEY,
  penjual_id INTEGER NOT NULL REFERENCES penjual(id) ON DELETE CASCADE,
  kedaluwarsa TEXT NOT NULL
);
`);
for (const kolom of [
  "penjual_id INTEGER REFERENCES penjual(id) ON DELETE SET NULL", // dari tautan penjual mana (null = langsung)
  "asal TEXT NOT NULL DEFAULT 'umum'",                            // umum | sekolah
  "kode_tiket TEXT",                                              // kode unik pembeli, dibuat saat lunas
  "urutan INTEGER",                                               // urutan lunas EduRun (1 = pertama)
]) { try { db.exec("ALTER TABLE orders ADD COLUMN " + kolom); } catch { /* kolom sudah ada */ } }
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS orders_kode_tiket ON orders(kode_tiket)");
db.exec("CREATE INDEX IF NOT EXISTS orders_penjual ON orders(penjual_id)");

// Verifikasi email: akun baru belum bisa masuk sebelum emailnya diverifikasi.
try {
  db.exec("ALTER TABLE users ADD COLUMN email_terverifikasi TEXT");
  // Akun yang dibuat sebelum fitur ini dianggap sudah terverifikasi agar tidak terkunci
  db.exec("UPDATE users SET email_terverifikasi = dibuat WHERE email_terverifikasi IS NULL");
} catch { /* kolom sudah ada */ }
db.exec(`
CREATE TABLE IF NOT EXISTS verifikasi (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  kode_hash TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  kedaluwarsa TEXT NOT NULL,
  percobaan INTEGER NOT NULL DEFAULT 0,
  dikirim TEXT NOT NULL
);
`);

// Catatan audit panel panitia: siapa (IP, perangkat) mengubah apa, dan setiap kunci admin yang salah.
db.exec(`
CREATE TABLE IF NOT EXISTS audit_admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  waktu TEXT NOT NULL DEFAULT (datetime('now')),
  ip TEXT, ua TEXT, metode TEXT, jalur TEXT, ringkas TEXT
);
`);
