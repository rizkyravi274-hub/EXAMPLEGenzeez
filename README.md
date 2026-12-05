# GenzeezCreativeID · Student Fest & Bengkulu Culture 2027

Website acara Hardiknas di Stadion Semarak, Kota Bengkulu. Stack: React + Vite (frontend), Express (backend), SQLite (`node:sqlite`), Midtrans (pembayaran), Google Sheets (rekap otomatis).

## Menjalankan
1. Pasang Node.js **22.13 atau lebih baru**, lalu cek dengan `node -v`.
2. Instal dependensi: `npm install`
3. Salin `.env.example` menjadi `.env`. Kalau kunci Midtrans belum diisi, situs berjalan dalam **mode demo**: pembayaran hanya disimulasikan.
4. Jalankan `npm run start`, lalu buka http://localhost:5173
   Perintah ini menjalankan dua server sekaligus: API (port 4000) dan tampilan (port 5173). Jangan hanya `npm run dev`: tanpa server API, login dan pembayaran gagal dengan pesan "Server API tidak menjawab".

Untuk produksi: `npm run prod` (build + server di `PORT`). Database tersimpan di `data/genzeez.db`, jadi rutin cadangkan file ini.

## Yang perlu Anda isi sebelum live
| Apa | Di mana |
|---|---|
| Nama badan, alamat, email, WhatsApp (semua yang bertanda `[ ... ]`) | `src/data/kontak.js` |
| Logo & nama sponsor | `src/data/sponsors.js` + gambar di `public/sponsor/` |
| Paket sponsor | `src/data/sponsors.js` → `PAKET_SPONSOR` |
| Foto lomba di balik kelopak rafflesia | Timpa file di `public/lomba/` (mis. `funrun-1.svg`), atau taruh JPG di sana dan tulis jalurnya di `foto` pada `src/data/katalog.js` |
| Jadwal, harga, hadiah, syarat lomba, paket bazar | `src/data/katalog.js` (dipakai juga oleh server) |
| FAQ & teks Kebijakan Privasi / S&K / Refund | `src/data/konten.js` |
| Kunci Midtrans, URL Google Sheets, ADMIN_KEY | `.env` |

> Dokumen hukum adalah **templat** yang disusun mengacu pada UU PDP 27/2022, UU ITE, PP 71/2019, PP 80/2019, dan UU Perlindungan Konsumen. Minta konsultan hukum meninjaunya sebelum situs dipublikasikan.

## Pembayaran (Midtrans)
- Metode yang didukung: QRIS, Visa/Mastercard/JCB, Virtual Account (BCA, BNI, BRI, Mandiri, Permata), GoPay, ShopeePay, dan gerai retail. Aktifkan metode di dashboard Midtrans.
- Isi `MIDTRANS_SERVER_KEY` dan `MIDTRANS_CLIENT_KEY` (mulai dari Sandbox).
- Di dashboard Midtrans, isi **Payment Notification URL** dengan `https://domain-anda/api/notify`.

## Rekap otomatis ke Google Sheets
Setiap pembayaran **lunas**, aduan baru, dan pendaftaran bazar otomatis ditambahkan sebagai satu baris baru. Cara pasangnya ada di `apps-script/Code.gs`. Ringkasnya:
1. Buat Google Sheet baru, buka Apps Script, lalu tempel isi `Code.gs`.
2. Deploy sebagai Web App dengan akses "Anyone".
3. Isi `GOOGLE_SHEETS_WEBHOOK_URL` dan `GOOGLE_SHEETS_SECRET` di `.env`.

Kalau pengiriman sempat gagal, server mencoba lagi setiap menit, dan baris yang sama tidak akan tercatat dua kali.

## Bazar
Formulir di `/bazar` tidak butuh akun dan tidak memungut pembayaran online. Setiap pendaftaran mendapat kode `BZR-…`, tersimpan di tabel `bazar`, dan masuk ke sheet "Bazar". Panitia mengonfirmasi slot lewat WhatsApp, lalu biaya dibayar. Hanya ada satu paket: stand 3×3 dengan listrik sudah termasuk. Harga, kategori, dan tanggal bazar ada di `BAZAR` dalam `src/data/katalog.js`.

## Tampilan
Gambar rafflesia ada di `public/rafflesia/`. Untuk melukis ulang: `node tools/lukis-rafflesia.cjs "$PWD/tmp-art"`, lalu `node tools/lukis-lambang.cjs "$PWD/tmp-art"`, kemudian ubah PNG hasilnya ke WebP dan timpa file di folder itu (butuh Playwright).

Arah visual dan token warna dijelaskan di `DESIGN.md`. Semua gaya ada di `src/styles.css`; warna lomba diatur lewat kelas `.c-biru`, `.c-kuning`, `.c-pink`, `.c-oranye`, `.c-hijau`, `.c-ungu`.

## Verifikasi email akun
Akun baru harus memverifikasi email sebelum bisa masuk atau membeli. Setelah mendaftar, server mengirim email berisi kode 6 angka dan tombol "Verifikasi email" (berlaku 30 menit). Pengguna yang mencoba masuk sebelum verifikasi diminta memasukkan kode, dan kode baru dikirim otomatis.

Isi pengaturan SMTP di `.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `PUBLIC_URL`). Untuk Gmail: aktifkan verifikasi 2 langkah, lalu buat **Sandi aplikasi** di Akun Google -> Keamanan, dan pakai itu sebagai `SMTP_PASS` (bukan kata sandi Gmail biasa). Gmail gratis dibatasi sekitar 500 email per hari; untuk penjualan besar, pakai layanan seperti Brevo atau Mailgun.

Tanpa SMTP: saat pengembangan, kode dicetak di log server dan ditampilkan di layar. Di produksi (`npm run prod`) pendaftaran ditolak sampai SMTP diisi.

Akun yang dibuat sebelum fitur ini dianggap sudah terverifikasi.

## Menyambungkan Midtrans (pembayaran sungguhan)
1. Daftar di https://dashboard.midtrans.com, lalu buka mode **Sandbox** dulu.
2. Settings -> Access Keys: salin **Server Key** dan **Client Key** ke `.env` (`MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`), biarkan `MIDTRANS_IS_PRODUCTION=false`.
3. Settings -> Payment -> **Notification URL**: isi `https://domain-anda/api/notify`. Tanpa ini pesanan tidak otomatis menjadi lunas (situs masih mengecek status saat pembeli kembali, tapi webhook adalah jalur utamanya).
4. Settings -> Snap Preferences: aktifkan metode bayar yang diinginkan (QRIS, VA, GoPay, ShopeePay, kartu).
5. Jalankan ulang server. Log harus menulis `Midtrans SANDBOX (uji coba) aktif`. Di `/admin` -> Ringkasan, kotak status Midtrans harus hijau "Tersambung".
6. Uji bayar dengan simulator Sandbox (https://simulator.sandbox.midtrans.com). Pesanan harus berubah Lunas dan QR masuk muncul di halaman Akun.
7. Untuk uang sungguhan: aktifkan akun Production di Midtrans (perlu verifikasi usaha), ganti kedua kunci dengan kunci Production, set `MIDTRANS_IS_PRODUCTION=true`, dan isi Notification URL di mode Production juga.

Pengamanan yang sudah ada: harga dihitung ulang di server, tanda tangan SHA-512 setiap notifikasi diperiksa, jumlah bayar dicocokkan dengan pesanan, dan pesanan hanya menjadi lunas sekali. Pesanan yang belum dibayar bisa dilanjutkan dari halaman Akun selama 24 jam.

## EduRun: penjual tiket, kode unik, dan kuota medali
- **Penjual tiket.** Panitia membuat akun penjual di `/admin` -> tab **Penjual** (nama, username, kode tautan, kata sandi awal). Penjual masuk di `/penjual` dan membagikan tautannya, misalnya `https://domain-anda/?ref=sman5`. Pembeli yang membuka tautan itu tercatat atas nama penjual tersebut selama 30 hari di perangkatnya.
- **Dashboard penjual** menampilkan nama pembeli, asal (Umum atau nama sekolah), status bayar, dan kode tiket, diperbarui otomatis tiap 10 detik. Email dan nomor HP pembeli tidak ditampilkan ke penjual.
- **Bayar dulu, baru lunas.** Pesanan dibuat dengan status "Menunggu bayar". Status hanya berubah menjadi Lunas setelah Midtrans mengonfirmasi pembayaran (webhook `/api/notify` atau cek status). Halaman checkout, Akun, dan dashboard penjual memantau statusnya secara langsung. Pesanan yang tidak dibayar dalam 24 jam menjadi Kedaluwarsa. Di mode demo, pembayaran dilakukan lewat halaman simulator terpisah (`/simulasi-bayar/<id>`), bukan otomatis.
- **Kode unik.** Saat lunas, setiap pembeli mendapat kode tiket (EduRun: `ER27-XXXXXX`, tiket konser: `TK27-XXXXXX`). Kode ini tampil di e-ticket, menjadi isi QR masuk, bisa dipakai untuk check-in, dan dikirim ke Google Sheets.
- **50 peserta pertama.** Urutan dihitung dari waktu lunas, dari seluruh penjualan. Peserta ke-1 sampai ke-50 tercatat "Sertifikat + medali" di sheet dan di e-ticket. Angka 50 diatur di `PARTYRUN_BONUS` pada `src/data/katalog.js`.
- **Google Sheets.** Kolom sheet "Pembayaran" sekarang: kode_tiket, order_id, waktu_bayar, item, qty, total, metode, pembeli, email, hp, asal, sekolah, penjual, urutan, bonus, status. Kalau sheet "Pembayaran" versi lama sudah ada, ganti namanya atau hapus, lalu tempel ulang `apps-script/Code.gs` dan deploy versi baru, supaya header baru dibuat otomatis.

## Rundown
Selama `RUNDOWN_DIBUKA = false` di `src/data/katalog.js`, jadwal hanya menampilkan tanggal dengan tulisan "Coming soon". Isi rundown ada di `RUNDOWN` pada file yang sama; ubah ke `true` saat sudah final.

## Membuka pendaftaran lomba
Ubah `LOMBA_DIBUKA = false` menjadi `true` di `src/data/katalog.js`. Selama `false`, tombol daftar lomba bertuliskan "Pendaftaran segera dibuka" dan server menolak pendaftaran lomba. `LOMBA_TAMPIL` mengatur tampilan: `true` = lomba tampil jelas, `false` = buram dengan tulisan "Coming soon". FunRun tidak terpengaruh.

## Logo sponsor
Taruh file logo di folder sesuai tingkatnya, tanpa mengedit kode:
`src/assets/sponsor/1-utama/`, `2-gold/`, `3-partner/`, `4-media/`.
Nama file menjadi nama sponsor (`bank-bengkulu.png` tampil sebagai "Bank Bengkulu"); awali angka untuk mengatur urutan. Logo otomatis dimuat ke kotak berukuran tetap sesuai tingkat. Tautan ke situs sponsor diisi di `TAUTAN` pada `src/data/sponsors.js`. Jalankan ulang `npm run start` atau build ulang setelah menambah file.

## Dashboard panitia
Buka `/admin`, lalu masukkan kunci admin. Kuncinya adalah `ADMIN_KEY` di `.env` (minimal 16 karakter, acak). Dashboard menampilkan:
- **Ringkasan**: pendapatan lunas, tiket terjual, pendaftar lomba, yang menunggu bayar, akun, bazar, aduan.
- **Transaksi**: semua pesanan dengan rincian pembeli, item, metode bayar, dan waktu. Bisa dicari, disaring per status, dan diunduh sebagai CSV.
- **Pengunjung** dan **Pendaftar lomba**: pembeli yang sudah lunas, dengan tombol "Tandai masuk" untuk check-in.
- **Akun**, **Bazar** (ubah status pendaftaran), dan **Aduan**.

Kunci hanya disimpan di tab browser (sessionStorage) dan diperiksa server di setiap permintaan. Jangan bagikan tautan dashboard bersama kuncinya.

## Bintang tamu
Data artis ada di `src/data/artis.js` dan fotonya di `public/artis/`. Saat ini satu bintang tamu nasional; isi bawaan masih pengganti. Tayangkan hanya artis yang kontraknya sudah ditandatangani, dengan foto resmi dari manajemen. Halaman daftar ada di `/artis`, profil tiap artis di `/artis/<slug>`.

## Pilihan tampilan dan pengaturan
Saat pertama dibuka di sebuah perangkat, situs menanyakan pilihan tampilan (interaktif atau sederhana). Pertanyaan ini hanya muncul sekali per perangkat. Jawaban disimpan di perangkat pengunjung saja (`localStorage`, kunci `gz-pref`) dan bisa diubah lewat tombol Pengaturan di header. Tampilan sederhana mematikan animasi dan mengganti rafflesia dengan daftar kartu lomba.

## QR masuk acara
QR hanya dibuat server untuk pesanan berstatus lunas (`pesananPublik` di `server/server.js`). Pesanan yang belum dibayar tidak punya QR, dan check-in menolak pesanan yang belum lunas.

## Panel panitia (API)
Semua permintaan memakai header `x-admin-key: <ADMIN_KEY>`.
- `GET /api/admin/pesanan`: semua pesanan
- `GET /api/admin/aduan`, `PATCH /api/admin/aduan/:kode` `{status, balasan}`: kelola aduan
- `GET /api/admin/ringkasan`, `GET /api/admin/akun`: angka ringkasan dan daftar akun untuk dashboard
- `GET /api/admin/bazar`, `PATCH /api/admin/bazar/:kode` `{status}` (`menunggu`, `diterima`, `ditolak`): kelola pendaftaran bazar
- `POST /api/admin/checkin` `{orderId}`: pindai e-ticket di pintu masuk


## Keamanan

Server menolak jalan di produksi (`NODE_ENV=production`) bila pengaturan belum aman: kunci Midtrans kosong
(mode demo = tiket bisa didapat tanpa bayar), `ADMIN_KEY` kurang dari 32 karakter, `PUBLIC_URL` bukan https,
SMTP kosong, atau `GOOGLE_SHEETS_SECRET` pendek. Pesan errornya menyebut apa yang harus diisi.

Perlindungan yang sudah ada dan diuji (`npm run uji:keamanan`, saat server dev hidup):

- Verifikasi email wajib menyertakan kata sandi pendaftar (mencegah pengambilalihan akun sebelum verifikasi).
- Permintaan pengubah data dari situs lain ditolak (cek header Origin), cookie `SameSite=Lax` dan `HttpOnly`.
- Pembatas percobaan per IP dan per akun; IP hanya dibaca dari proxy bila `TRUST_PROXY` diatur.
- Hash kata sandi scrypt asinkron, panjang sandi maksimal 128, waktu jawab login sama untuk akun ada/tidak ada.
- Kunci admin salah 10 kali dari satu IP dikunci 30 menit; semua perubahan data oleh admin dan kunci salah
  tercatat di tabel `audit_admin` (lihat `/api/admin/audit`).
- Webhook Midtrans: tanda tangan SHA-512 dicek dengan perbandingan waktu-konstan, jumlah harus sama dengan pesanan,
  refund/chargeback membuat tiket tidak berlaku.
- Header: CSP (skrip hanya dari situs sendiri dan Midtrans), HSTS, nosniff, frame-ancestors, `Cache-Control: no-store` di API.
- JSON rusak dijawab 400, terlalu besar 413, cookie rusak tidak menyebabkan error 500.

Yang masih harus dilakukan di luar kode: penetration test oleh pihak ketiga sebelum penjualan dibuka,
HTTPS di hosting, dan cadangan database terjadwal.
