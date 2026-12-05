# Design: "Poster pensi & stiker"

Arah visual Student Fest & Bengkulu Culture 2027. File ini menggantikan arah lama ("Rafflesia Mekar").

## Gagasan
Situs terasa seperti poster pentas seni sekolah: huruf poster yang rapat dan tinggi, banyak ruang kosong, dan judul yang hidup: tiap hurufnya menebal mengikuti kursor atau jari. Rafflesia jadi pusat bagian lomba. Tiap kelopak adalah satu lomba dan cakram tengah adalah konser puncak. Di desktop bunga dipotong separuh di tepi kanan layar; di ponsel tampil utuh.

## Warna
Palet sengaja ditahan: navy, kertas krem hangat, dan satu warna utama. Warna lomba hanya muncul sebagai penanda kecil.

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--navy` | `#17124a` | Teks, panggung lomba, tiket unggulan |
| `--paper` | `#f4f0ea` (gelap: `#16142a`) | Latar halaman: krem hangat di siang hari, nila kelabu di malam hari |
| `--brand` | `#c2352e` | Tombol utama, pita berjalan |
| `--gold` | `#e8b54a` | Aksen kecil: tanggal, label konser |
| `--cream` | `#f6e7da` | Bintil rafflesia, label kelopak |
| `--biru` `--kuning` `--pink` `--oranye` `--hijau` `--ungu` | diredam | Titik penanda, ikon lomba, jam di jadwal |

Bunga rafflesia adalah lukisan beresolusi tinggi (kelopak merah bata dengan tekstur kulit dan bintil krem yang timbul), disimpan di `public/rafflesia/`. Lukisan dibuat oleh `tools/lukis-rafflesia.cjs`; jalankan ulang skrip itu bila ingin mengubah warna atau bentuknya. Kelopak terpilih bergaris emas dan memperlihatkan foto lombanya. Jangan membanjiri satu bagian penuh dengan warna lomba.

## Huruf
- Judul: Big Shoulders Display 900, huruf besar, tinggi baris 0,9.
- Isi: Plus Jakarta Sans.
- Angka besar (hitung mundur, jam acara, harga total) memakai huruf judul.

## Bentuk dan gerak
- Tombol dan chip berbentuk pil. Kartu besar bersudut 28 px.
- Gerak hanya menjawab aksi pengguna: judul menebal di dekat kursor, bunga berputar ke kelopak yang dipilih, tiket lurus saat disentuh, sorot lampu konser mengikuti kursor. Gerak otomatis hanya pita berjalan dan gelombang pelan di judul saat tidak disentuh. Semua mati bila `prefers-reduced-motion` aktif.

## Yang dihindari
Gradasi sebagai hiasan, bayangan abu-abu seragam, label huruf besar kecil di atas setiap judul, dan kartu identik berjajar.

## Tabut
Siluet tabut Bengkulu (komponen `Tabut` di `src/components/Rafflesia.jsx`) dipakai sebagai motif pendamping: cap air di hero, pemisah di pita berjalan, penanda bagian lokasi, dan deretan di footer. Gambarnya gaya bebas, bukan tiruan persis Tugu Tabut.
