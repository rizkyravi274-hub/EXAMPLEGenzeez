import { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon.jsx";
import { RafflesiaMark } from "../components/Rafflesia.jsx";
import { PRODUK, rp } from "../data/katalog.js";

/* Dashboard panitia. Kunci admin (ADMIN_KEY di .env) diketik saat masuk dan hanya
   disimpan di sessionStorage tab ini; hilang begitu tab ditutup. Semua data diambil
   dari /api/admin/* yang memeriksa kunci di server. */
const KUNCI = "gz-admin";
const STATUS = { paid: ["Lunas", "ok"], pending: ["Menunggu bayar", "wait"], expired: ["Kedaluwarsa", ""], failed: ["Gagal", ""], refunded: ["Dana dikembalikan", ""] };
const waktu = (s) => (s ? new Date(s.replace(" ", "T") + "Z").toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–");
const grup = (o) => PRODUK[o.produk]?.grup;

function unduhCsv(nama, baris) {
  if (!baris.length) return;
  const kol = Object.keys(baris[0]);
  // Excel menjalankan sel yang diawali = + - @ sebagai rumus; beri tanda petik agar tetap teks
  const sel = (v) => { let t = v == null ? "" : String(v); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  const csv = "﻿" + [kol.join(","), ...baris.map((b) => kol.map((k) => sel(b[k])).join(","))].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = nama + "-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

function Tabel({ kolom, baris, kunci, kosong, rinci }) {
  const [buka, setBuka] = useState(null);
  if (!baris.length) return <p className="adm-empty">{kosong}</p>;
  return (
    <div className="adm-scroll">
      <table className="adm-table">
        <thead><tr>{kolom.map((k) => <th key={k[0]} scope="col">{k[0]}</th>)}{rinci && <th><span className="sr">Rincian</span></th>}</tr></thead>
        <tbody>
          {baris.map((b) => {
            const id = b[kunci];
            return [
              <tr key={id}>
                {kolom.map((k) => <td key={k[0]} data-th={k[0]}>{k[1](b)}</td>)}
                {rinci && <td><button className="linkish" aria-expanded={buka === id} onClick={() => setBuka(buka === id ? null : id)}>{buka === id ? "Tutup" : "Rincian"}</button></td>}
              </tr>,
              rinci && buka === id && <tr key={id + "-r"} className="adm-detail"><td colSpan={kolom.length + 1}>{rinci(b)}</td></tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Admin() {
  const [kunci, setKunci] = useState(() => { try { return sessionStorage.getItem(KUNCI) || ""; } catch { return ""; } });
  const [isi, setIsi] = useState("");
  const [galat, setGalat] = useState("");
  const [d, setD] = useState(null);
  const [tab, setTab] = useState("ringkasan");
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState("semua");
  const [pesan, setPesan] = useState("");

  const minta = useCallback(async (jalur, opsi = {}, k = kunci) => {
    const r = await fetch("/api/admin/" + jalur, { ...opsi, headers: { "x-admin-key": k, ...(opsi.body ? { "Content-Type": "application/json" } : {}) } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "Permintaan gagal (" + r.status + ")"), { status: r.status });
    return j;
  }, [kunci]);

  const muat = useCallback(async (k = kunci) => {
    try {
      const ringkasan = await minta("ringkasan", {}, k); // satu permintaan dulu: kunci salah berhenti di sini
      const [pesanan, akun, bazar, aduan, penjual] = await Promise.all(["pesanan", "akun", "bazar", "aduan", "penjual"].map((x) => minta(x, {}, k)));
      const midtrans = await minta("midtrans", {}, k).catch(() => ({ ok: false, mode: "?", pesan: "Status Midtrans tidak bisa diperiksa." }));
      setD({ ringkasan, pesanan, akun, bazar, aduan, penjual, midtrans, pada: new Date() });
      setGalat("");
      return true;
    } catch (e) {
      setGalat(e.message);
      if (e.status === 401) { setD(null); setKunci(""); try { sessionStorage.removeItem(KUNCI); } catch { /* */ } }
      return false;
    }
  }, [kunci, minta]);

  useEffect(() => { if (kunci) muat(); }, []); // eslint-disable-line

  const masuk = async (e) => {
    e.preventDefault();
    if (await muat(isi)) { setKunci(isi); try { sessionStorage.setItem(KUNCI, isi); } catch { /* */ } setIsi(""); }
  };
  const keluar = () => { setKunci(""); setD(null); try { sessionStorage.removeItem(KUNCI); } catch { /* */ } };
  const aksi = async (teks, jalur, opsi) => {
    try { await minta(jalur, opsi); setPesan(teks); await muat(); } catch (e) { setPesan(e.message); }
  };
  const cocok = useCallback((b) => !cari.trim() || Object.values(b).some((v) => String(v ?? "").toLowerCase().includes(cari.trim().toLowerCase())), [cari]);

  const data = useMemo(() => {
    if (!d) return null;
    const pesanan = d.pesanan.filter(cocok);
    return {
      transaksi: pesanan.filter((o) => saring === "semua" || o.status === saring),
      pengunjung: pesanan.filter((o) => o.status === "paid" && grup(o) === "tiket"),
      pendaftar: pesanan.filter((o) => grup(o) === "lomba" && o.status === "paid"),
      akun: d.akun.filter(cocok), bazar: d.bazar.filter(cocok), aduan: d.aduan.filter(cocok), penjual: d.penjual.filter(cocok),
    };
  }, [d, cocok, saring]);

  if (!d) {
    return (
      <main className="adm-login" id="isi">
        <form className="auth-card" onSubmit={masuk}>
          <RafflesiaMark size={48} />
          <h1>Dashboard panitia</h1>
          <p className="muted">Masukkan kunci admin. Kunci ini sama dengan <code>ADMIN_KEY</code> di file <code>.env</code> server.</p>
          <div className="field">
            <label htmlFor="adm-k">Kunci admin</label>
            <input id="adm-k" type="password" autoComplete="off" value={isi} onChange={(e) => setIsi(e.target.value)} required />
          </div>
          {galat && <p className="form-err" role="alert"><Icon name="info" size={18} />{galat}</p>}
          <button className="btn lg block">Masuk</button>
          <a href="/" className="linkish">Kembali ke situs</a>
        </form>
      </main>
    );
  }

  const r = d.ringkasan;
  const TAB = [
    ["ringkasan", "Ringkasan", null], ["transaksi", "Transaksi", d.pesanan.length], ["pengunjung", "Pengunjung", r.tiketTerjual],
    ["pendaftar", "Pendaftar lomba", r.pendaftarLomba], ["penjual", "Penjual", d.penjual.length], ["akun", "Akun", r.akun], ["bazar", "Bazar", r.bazar], ["aduan", "Aduan", d.aduan.length],
  ];
  const st = (o) => <span className={"pill " + (STATUS[o.status]?.[1] || "")}>{STATUS[o.status]?.[0] || o.status}</span>;
  const rincian = (o) => (
    <dl className="adm-dl">
      <div><dt>ID pesanan</dt><dd>{o.id}</dd></div>
      <div><dt>Pembeli</dt><dd>{o.pembeli}</dd></div>
      <div><dt>Email</dt><dd>{o.email}</dd></div>
      <div><dt>WhatsApp</dt><dd>{o.hp}</dd></div>
      <div><dt>Kode tiket</dt><dd>{o.kode_tiket || "Belum ada (belum lunas)"}</dd></div>
      <div><dt>Asal</dt><dd>{o.asal === "sekolah" ? "Sekolah: " + o.sekolah : "Umum"}</dd></div>
      <div><dt>Penjual</dt><dd>{o.penjual_nama || "Langsung"}</dd></div>
      {o.urutan && <div><dt>Urutan EduRun</dt><dd>Ke-{o.urutan}{o.urutan <= 50 ? ", dapat sertifikat dan medali" : ""}</dd></div>}
      <div><dt>Item</dt><dd>{o.nama_item}</dd></div>
      <div><dt>Harga satuan × jumlah</dt><dd>{rp(o.harga)} × {o.qty}</dd></div>
      <div><dt>Total</dt><dd>{rp(o.total)}</dd></div>
      <div><dt>Metode bayar</dt><dd>{o.metode || "–"}</dd></div>
      <div><dt>Dibuat</dt><dd>{waktu(o.dibuat)}</dd></div>
      <div><dt>Dibayar</dt><dd>{waktu(o.dibayar)}</dd></div>
      <div><dt>Masuk acara</dt><dd>{o.hadir ? waktu(o.hadir) : "Belum"}</dd></div>
      <div><dt>Terkirim ke Sheets</dt><dd>{o.sync_sheets ? waktu(o.sync_sheets) : "Belum"}</dd></div>
    </dl>
  );
  const masukAcara = (o) => o.hadir
    ? <span className="pill ok">Masuk {waktu(o.hadir)}</span>
    : <button className="btn sm" onClick={() => aksi(`${o.pembeli} ditandai masuk.`, "checkin", { method: "POST", body: JSON.stringify({ orderId: o.id }) })}>Tandai masuk</button>;

  return (
    <div className="adm">
      <header className="adm-top">
        <a href="/" className="brand"><RafflesiaMark size={34} /><span>Student Fest<small>Dashboard panitia</small></span></a>
        <p className="muted small">Diperbarui {d.pada.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}{r.demo ? ". Mode demo: pembayaran disimulasikan." : ""}</p>
        <button className="btn ghost sm" onClick={() => muat()}>Muat ulang</button>
        <button className="btn ghost sm" onClick={keluar}><Icon name="logout" size={16} />Keluar</button>
      </header>

      <nav className="adm-tabs" aria-label="Bagian dashboard">
        {TAB.map(([v, t, n]) => (
          <button key={v} aria-current={tab === v ? "page" : undefined} className={tab === v ? "on" : ""} onClick={() => { setTab(v); setPesan(""); }}>{t}{n != null && <i>{n}</i>}</button>
        ))}
      </nav>

      <main className="adm-main" id="isi">
        {galat && <p className="form-err" role="alert"><Icon name="info" size={18} />{galat}</p>}
        {pesan && <p className="adm-note" role="status">{pesan}</p>}

        {tab !== "ringkasan" && (
          <div className="adm-tools">
            <div className="help-search"><Icon name="search" size={18} /><input type="search" placeholder="Cari nama, email, nomor, atau ID" aria-label="Cari" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
            {tab === "transaksi" && (
              <select aria-label="Saring status" value={saring} onChange={(e) => setSaring(e.target.value)}>
                <option value="semua">Semua status</option><option value="paid">Lunas</option><option value="pending">Menunggu bayar</option><option value="expired">Kedaluwarsa</option><option value="failed">Gagal</option>
              </select>
            )}
            <button className="btn ghost sm" onClick={() => unduhCsv(tab, data[tab])}><Icon name="download" size={16} />Unduh CSV</button>
          </div>
        )}

        {tab === "ringkasan" && (
          <>
            <p className={"adm-mt " + (d.midtrans.ok ? "ok" : "no")} role="status">
              <b>Midtrans {d.midtrans.mode}</b>{d.midtrans.pesan}
            </p>
            <div className="adm-stats">
              <div className="big"><span>Pendapatan lunas</span><b>{rp(r.pendapatan)}</b><small>{r.transaksiLunas} transaksi</small></div>
              <div><span>Tiket terjual</span><b>{r.tiketTerjual}</b><small>{r.sudahMasuk} pesanan sudah masuk acara</small></div>
              <div><span>Pendaftar lomba</span><b>{r.pendaftarLomba}</b><small>pendaftaran lunas</small></div>
              <div><span>Menunggu bayar</span><b>{r.menungguBayar}</b><small>belum mendapat QR masuk</small></div>
              <div><span>Akun terdaftar</span><b>{r.akun}</b><small>pengguna situs</small></div>
              <div><span>Pendaftar bazar</span><b>{r.bazar}</b><small>{r.bazarMenunggu} menunggu konfirmasi</small></div>
              <div><span>Aduan terbuka</span><b>{r.aduanTerbuka}</b><small>belum selesai</small></div>
            </div>
            <h2>Penjualan per produk</h2>
            <Tabel kunci="produk" kosong="Belum ada transaksi lunas." baris={r.perProduk} kolom={[
              ["Produk", (p) => p.nama], ["Jenis", (p) => (p.grup === "tiket" ? "Tiket" : "Lomba")], ["Transaksi", (p) => p.transaksi], ["Jumlah", (p) => p.qty], ["Pendapatan", (p) => rp(p.total)],
            ]} />
          </>
        )}

        {tab === "transaksi" && <Tabel kunci="id" kosong="Tidak ada transaksi yang cocok." baris={data.transaksi} rinci={rincian} kolom={[
          ["Waktu", (o) => waktu(o.dibuat)], ["Kode tiket", (o) => (o.kode_tiket ? <code>{o.kode_tiket}</code> : "–")], ["Pembeli", (o) => o.pembeli], ["Dari", (o) => (o.asal === "sekolah" ? o.sekolah : "Umum")], ["Penjual", (o) => o.penjual_nama || "Langsung"], ["Item", (o) => `${o.nama_item} × ${o.qty}`], ["Total", (o) => rp(o.total)], ["Status", st],
        ]} />}

        {tab === "pengunjung" && <Tabel kunci="id" kosong="Belum ada pembeli tiket yang lunas." baris={data.pengunjung} rinci={rincian} kolom={[
          ["Nama", (o) => o.pembeli], ["WhatsApp", (o) => o.hp], ["Tiket", (o) => o.nama_item], ["Jumlah", (o) => o.qty], ["ID", (o) => <code>{o.id}</code>], ["Masuk acara", masukAcara],
        ]} />}

        {tab === "pendaftar" && <Tabel kunci="id" kosong="Belum ada pendaftar lomba yang lunas." baris={data.pendaftar} rinci={rincian} kolom={[
          ["Nama", (o) => o.pembeli], ["Lomba", (o) => o.nama_item.replace("Pendaftaran ", "")], ["Sekolah / tim", (o) => o.sekolah || "–"], ["WhatsApp", (o) => o.hp], ["Dibayar", (o) => waktu(o.dibayar)], ["Daftar ulang", masukAcara],
        ]} />}

        {tab === "penjual" && <PenjualAdmin baris={data.penjual} aksi={aksi} />}

        {tab === "akun" && <Tabel kunci="id" kosong="Belum ada akun." baris={data.akun} kolom={[
          ["Nama", (u) => u.nama], ["Email", (u) => u.email], ["WhatsApp", (u) => u.hp], ["Usia", (u) => (u.izin_wali ? "Di bawah 18, izin wali" : "18+")], ["Bergabung", (u) => waktu(u.dibuat)], ["Pesanan", (u) => u.pesanan], ["Belanja lunas", (u) => rp(u.belanja)],
        ]} />}

        {tab === "bazar" && <Tabel kunci="kode" kosong="Belum ada pendaftar bazar." baris={data.bazar} kolom={[
          ["Kode", (b) => <code>{b.kode}</code>], ["Usaha", (b) => b.usaha], ["Penanggung jawab", (b) => b.pemilik], ["WhatsApp", (b) => b.hp], ["Kategori", (b) => b.kategori], ["Biaya", (b) => rp(b.biaya)],
          ["Status", (b) => (
            <select aria-label={"Status " + b.usaha} value={b.status} onChange={(e) => aksi(`${b.usaha}: ${e.target.value}.`, "bazar/" + b.kode, { method: "PATCH", body: JSON.stringify({ status: e.target.value }) })}>
              <option value="menunggu">Menunggu</option><option value="diterima">Diterima</option><option value="ditolak">Ditolak</option>
            </select>
          )],
        ]} rinci={(b) => <dl className="adm-dl"><div><dt>Email</dt><dd>{b.email}</dd></div><div><dt>Instagram</dt><dd>{b.instagram ? "@" + b.instagram : "–"}</dd></div><div><dt>Paket</dt><dd>{b.paket}</dd></div><div><dt>Mendaftar</dt><dd>{waktu(b.dibuat)}</dd></div><div className="wide"><dt>Yang dijual</dt><dd>{b.produk}</dd></div></dl>} />}

        {tab === "aduan" && <Tabel kunci="kode" kosong="Belum ada aduan." baris={data.aduan} kolom={[
          ["Kode", (a) => <code>{a.kode}</code>], ["Jenis", (a) => a.jenis], ["Kategori", (a) => a.kategori], ["Nama", (a) => a.nama], ["Masuk", (a) => waktu(a.dibuat)], ["Status", (a) => <span className={"pill " + (a.status === "selesai" ? "ok" : "wait")}>{a.status}</span>],
        ]} rinci={(a) => <dl className="adm-dl"><div><dt>Email</dt><dd>{a.email}</dd></div><div><dt>WhatsApp</dt><dd>{a.hp || "–"}</dd></div><div><dt>ID pesanan</dt><dd>{a.order_id || "–"}</dd></div><div className="wide"><dt>Pesan</dt><dd>{a.pesan}</dd></div><div className="wide"><dt>Balasan</dt><dd>{a.balasan || "Belum dibalas"}</dd></div></dl>} />}
      </main>
    </div>
  );
}

/* Kelola akun penjual tiket: buat akun, lihat penjualan, nonaktifkan, atur ulang kata sandi */
function PenjualAdmin({ baris, aksi }) {
  const [f, setF] = useState({ nama: "", username: "", kode: "", password: "" });
  const [err, setErr] = useState("");
  const asal = window.location.origin;
  const buat = async (e) => {
    e.preventDefault(); setErr("");
    if (f.password.length < 8) return setErr("Kata sandi minimal 8 karakter.");
    await aksi(`Penjual ${f.nama} dibuat. Berikan username dan kata sandinya; tautannya ada di tabel.`, "penjual", { method: "POST", body: JSON.stringify(f) });
    setF({ nama: "", username: "", kode: "", password: "" });
  };
  const sandi = (p) => {
    const pw = window.prompt(`Kata sandi baru untuk ${p.nama} (minimal 8 karakter):`);
    if (pw) aksi(`Kata sandi ${p.nama} diganti. Sesi lamanya ditutup.`, "penjual/" + p.id, { method: "PATCH", body: JSON.stringify({ password: pw }) });
  };
  return (
    <>
      <form className="pj-form" onSubmit={buat}>
        <h2>Tambah penjual</h2>
        <div className="grid2">
          <div className="field"><label htmlFor="pa-n">Nama penjual</label><input id="pa-n" value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} placeholder="mis. Rina (OSIS SMAN 5)" required /></div>
          <div className="field"><label htmlFor="pa-u">Username untuk masuk</label><input id="pa-u" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} placeholder="mis. rina" autoCapitalize="none" required /></div>
          <div className="field"><label htmlFor="pa-k">Kode tautan</label><input id="pa-k" value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value })} placeholder="mis. sman5" autoCapitalize="none" required /><p className="field-hint">Tautannya menjadi {asal}/?ref={f.kode || "kode"}</p></div>
          <div className="field"><label htmlFor="pa-p">Kata sandi awal</label><input id="pa-p" type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} placeholder="minimal 8 karakter" required /></div>
        </div>
        {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}
        <button className="btn">Buat akun penjual</button>
      </form>

      <h2>Daftar penjual</h2>
      <Tabel kunci="id" kosong="Belum ada penjual. Buat akun pertama di atas." baris={baris} kolom={[
        ["Nama", (p) => p.nama], ["Username", (p) => p.username],
        ["Tautan", (p) => <code>{"/?ref=" + p.kode}</code>],
        ["Lunas", (p) => p.lunas], ["Menunggu", (p) => p.menunggu], ["Pendapatan", (p) => rp(p.pendapatan)],
        ["Status", (p) => <span className={"pill " + (p.aktif ? "ok" : "")}>{p.aktif ? "Aktif" : "Nonaktif"}</span>],
        ["Aksi", (p) => (
          <span className="row">
            <button className="linkish" onClick={() => sandi(p)}>Ganti sandi</button>
            <button className="linkish" onClick={() => aksi(`${p.nama} ${p.aktif ? "dinonaktifkan" : "diaktifkan"}.`, "penjual/" + p.id, { method: "PATCH", body: JSON.stringify({ aktif: !p.aktif }) })}>{p.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
          </span>
        )],
      ]} />
      <p className="muted small">Penjual masuk di <code>{asal}/penjual</code>. Mereka hanya melihat nama, asal, status, dan kode tiket pembeli dari tautannya sendiri.</p>
    </>
  );
}
