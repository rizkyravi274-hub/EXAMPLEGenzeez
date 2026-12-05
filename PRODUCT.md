# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Pelajar SD sampai SMA/SMK/MA se-Bengkulu (sebagian besar di bawah 18 tahun) yang mendaftar lomba atau membeli tiket konser. Kebanyakan membuka situs dari ponsel.
- Guru, pembina, dan orang tua yang mendaftarkan tim atau kontingen sekolah.
- Masyarakat umum yang ikut EduRun atau menonton konser.
- Calon sponsor yang menilai apakah acara ini layak didukung.

## Product Purpose
Website resmi Student Fest & Bengkulu Culture 2027, rangkaian acara peringatan Hari Pendidikan Nasional (23 April – 2 Mei 2027) yang diselenggarakan GenzeezCreativeID. Pengunjung bisa melihat lomba dan jadwal, membuat akun, mendaftar lomba (EduRun, Taekwondo, Mewarnai, LCC, Cosplay Competition, Beyblade) atau membeli tiket, mendaftar stand bazar, membayar online, menyimpan e-ticket QR, dan meminta bantuan atau mengajukan aduan. Situs ini berhasil kalau pelajar bisa mendaftar dan membayar dari ponsel tanpa bingung, dan panitia menerima setiap pembayaran secara otomatis.

## Positioning
Festival pelajar yang menggabungkan Hari Pendidikan Nasional dengan budaya Bengkulu (rafflesia, besurek). Dibuat oleh dan untuk anak muda Bengkulu.

## Operating Context
- Semua acara diadakan di Stadion Semarak, Kota Bengkulu.
- Pembayaran lewat Midtrans Snap: QRIS, Visa/Mastercard, Virtual Account, dan e-wallet.
- Setiap pembayaran lunas otomatis ditambahkan sebagai baris baru di Google Sheets panitia lewat Apps Script webhook.
- E-ticket QR dipindai di pintu masuk lewat endpoint check-in admin.

## Capabilities and Constraints
- Stack: React 18 + Vite di frontend, Express di backend, database SQLite (`node:sqlite`).
- Akun wajib dibuat untuk checkout. Nomor HP wajib diisi saat registrasi.
- Harga ditentukan di server, bukan di browser.
- Pusat bantuan: FAQ, formulir aduan dengan nomor tiket yang bisa dilacak, dan kontak dukungan.
- Harus mematuhi UU PDP No. 27/2022 (persetujuan, data anak, hak hapus data), PP 80/2019 tentang PMSE (identitas penjual, harga jelas, syarat, refund), dan UU Perlindungan Konsumen No. 8/1999.
- Belum diputuskan: nama badan hukum penyelenggara, alamat resmi, email resmi, nomor WhatsApp asli. Semuanya masih placeholder bertanda `[ ... ]`.

## Brand Commitments
- Nama: GenzeezCreativeID; acara: Student Fest & Bengkulu Culture 2027.
- Motif rafflesia (Rafflesia arnoldii) adalah identitas utama.
- Warna boleh ramai asal tidak norak, karena situs ini mewakili anak muda.
- Mode terang dan gelap bisa diganti lewat tombol di header.

## Evidence on Hand
- Belum ada testimoni asli. Testimoni contoh sudah dihapus, dan jangan membuat testimoni baru.
- Belum ada sponsor yang terkonfirmasi. Panel sponsor hanya berisi placeholder di `src/data/sponsors.js`.
- Bintang tamu dan juri belum diumumkan, jadi yang ditampilkan hanya perannya.
- Jangan mencantumkan instansi pemerintah atau merek apa pun sebagai pendukung sebelum ada persetujuan tertulis.

## Product Principles
1. Mendaftar dan membayar dari ponsel harus selesai dalam satu alur yang jelas.
2. Jangan mengklaim sesuatu yang belum ada buktinya: sponsor, testimoni, maupun bintang tamu.
3. Data pelajar dikumpulkan seminimal mungkin dan dijaga sesuai UU PDP.
4. Budaya Bengkulu tampil lewat detail visual, bukan lewat tempelan dekorasi.

## Accessibility & Inclusion
Target WCAG 2.2 AA. Kontras harus aman di mode terang dan gelap, situs bisa dipakai penuh dengan keyboard, dan animasi mengikuti pengaturan `prefers-reduced-motion`.
