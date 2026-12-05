import { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon.jsx";
import { RafflesiaMark } from "../components/Rafflesia.jsx";
import { PARTYRUN_BONUS, rp } from "../data/katalog.js";

/* Dashboard penjual tiket. Akun dibuat panitia di /admin -> Penjual.
   Penjual membagikan tautannya (https://domain/?ref=KODE); setiap pembelian lewat tautan itu
   muncul di sini dengan nama pembeli, asal (umum / nama sekolah), status bayar, dan kode tiket.
   Data diperbarui otomatis tiap 10 detik. */
const STATUS = { paid: ["Lunas", "ok"], pending: ["Menunggu bayar", "wait"], expired: ["Kedaluwarsa", ""], failed: ["Gagal", ""], refunded: ["Dana dikembalikan", ""] };
const waktu = (s) => (s ? new Date(s.replace(" ", "T") + "Z").toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "–");

async function minta(jalur, body) {
  const r = await fetch("/api/penjual/" + jalur, {
    method: body ? "POST" : "GET", credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (!r) throw Object.assign(new Error("Tidak terhubung ke server. Periksa koneksi."), { status: 0 });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Permintaan gagal."), { status: r.status });
  return j;
}

export default function Penjual() {
  const [d, setD] = useState(null);
  const [cek, setCek] = useState(true);
  const [f, setF] = useState({ username: "", password: "" });
  const [err, setErr] = useState("");
  const [saring, setSaring] = useState("semua");
  const [cari, setCari] = useState("");
  const [salin, setSalin] = useState(false);

  const muat = useCallback(async () => {
    try { setD(await minta("saya")); setErr(""); }
    catch (e) { if (e.status === 401) setD(null); else setErr(e.message); }
    finally { setCek(false); }
  }, []);

  useEffect(() => { muat(); }, [muat]);
  // Pembaruan langsung: tarik data tiap 10 detik selama tab terbuka
  useEffect(() => {
    if (!d) return;
    const t = setInterval(() => { if (!document.hidden) muat(); }, 10000);
    return () => clearInterval(t);
  }, [d ? d.penjual.id : null, muat]); // eslint-disable-line

  const masuk = async (e) => {
    e.preventDefault(); setErr("");
    try { await minta("masuk", f); setF({ username: "", password: "" }); await muat(); }
    catch (ex) { setErr(ex.message); }
  };
  const keluar = async () => { await minta("keluar", {}).catch(() => {}); setD(null); };

  const tautan = d ? `${window.location.origin}/?ref=${d.penjual.kode}` : "";
  const salinTautan = async () => {
    try { await navigator.clipboard.writeText(tautan); setSalin(true); setTimeout(() => setSalin(false), 2000); } catch { /* izinkan salin manual */ }
  };

  const baris = useMemo(() => (d?.pesanan || []).filter((o) =>
    (saring === "semua" || o.status === saring || (saring === "sekolah" && o.asal === "sekolah" && o.status === "paid") || (saring === "umum" && o.asal !== "sekolah" && o.status === "paid"))
    && (!cari.trim() || [o.pembeli, o.sekolah, o.kode_tiket].some((v) => String(v || "").toLowerCase().includes(cari.trim().toLowerCase())))
  ), [d, saring, cari]);

  if (cek) return <main className="adm-login" id="isi"><div className="spinner" aria-label="Memuat" /></main>;

  if (!d) {
    return (
      <main className="adm-login" id="isi">
        <form className="auth-card" onSubmit={masuk}>
          <RafflesiaMark size={48} />
          <h1>Masuk penjual tiket</h1>
          <p className="muted">Khusus penjual tiket EduRun yang akunnya dibuat panitia. Lupa kata sandi? Minta panitia mengaturnya ulang.</p>
          <div className="field">
            <label htmlFor="pj-u">Username</label>
            <input id="pj-u" autoComplete="username" autoCapitalize="none" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="pj-p">Kata sandi</label>
            <input id="pj-p" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
          </div>
          {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}
          <button className="btn lg block">Masuk</button>
          <a href="/" className="linkish">Kembali ke situs</a>
        </form>
      </main>
    );
  }

  const r = d.ringkasan;
  return (
    <div className="adm">
      <header className="adm-top">
        <a href="/" className="brand"><RafflesiaMark size={34} /><span>{d.penjual.nama}<small>Penjual tiket EduRun</small></span></a>
        <p className="muted small live"><i aria-hidden="true" />Diperbarui otomatis, terakhir {new Date(d.pada).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
        <button className="btn ghost sm" onClick={keluar}><Icon name="logout" size={16} />Keluar</button>
      </header>

      <main className="adm-main" id="isi">
        <section className="pj-link" aria-labelledby="pj-l">
          <h2 id="pj-l">Tautan penjualanmu</h2>
          <p className="muted">Bagikan tautan ini. Setiap tiket yang dibeli lewat tautan ini tercatat atas namamu.</p>
          <div className="pj-copy">
            <code>{tautan}</code>
            <button className="btn sm" onClick={salinTautan}>{salin ? "Tersalin" : "Salin tautan"}</button>
          </div>
        </section>

        {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}

        <div className="adm-stats">
          <div className="big"><span>Tiket lunas</span><b>{r.lunas}</b><small>{rp(r.pendapatan)}</small></div>
          <div><span>Menunggu bayar</span><b>{r.menunggu}</b><small>belum lunas, belum dapat kode</small></div>
          <div><span>Dari sekolah</span><b>{r.sekolah}</b><small>pembeli lunas</small></div>
          <div><span>Umum</span><b>{r.umum}</b><small>pembeli lunas</small></div>
        </div>

        <h2>Riwayat pembeli</h2>
        <div className="adm-tools">
          <div className="help-search"><Icon name="search" size={18} /><input type="search" placeholder="Cari nama, sekolah, atau kode tiket" aria-label="Cari" value={cari} onChange={(e) => setCari(e.target.value)} /></div>
          <select aria-label="Saring" value={saring} onChange={(e) => setSaring(e.target.value)}>
            <option value="semua">Semua</option><option value="paid">Lunas</option><option value="pending">Menunggu bayar</option>
            <option value="sekolah">Lunas, dari sekolah</option><option value="umum">Lunas, umum</option>
          </select>
        </div>
        {baris.length === 0 ? (
          <p className="adm-empty">{d.pesanan.length ? "Tidak ada pembeli yang cocok." : "Belum ada pembeli lewat tautanmu. Bagikan tautan di atas untuk mulai."}</p>
        ) : (
          <div className="adm-scroll">
            <table className="adm-table">
              <thead><tr><th scope="col">Waktu</th><th scope="col">Nama pembeli</th><th scope="col">Dari</th><th scope="col">Tiket</th><th scope="col">Status</th><th scope="col">Kode tiket</th></tr></thead>
              <tbody>
                {baris.map((o) => {
                  const [lbl, cls] = STATUS[o.status] || [o.status, ""];
                  return (
                    <tr key={o.id}>
                      <td>{waktu(o.dibayar || o.dibuat)}</td>
                      <td>{o.pembeli}</td>
                      <td>{o.asal === "sekolah" ? o.sekolah : "Umum"}</td>
                      <td>{o.nama_item}{o.qty > 1 ? " × " + o.qty : ""}</td>
                      <td><span className={"pill " + cls}>{lbl}</span></td>
                      <td>{o.kode_tiket ? <><code>{o.kode_tiket}</code>{o.bonus && <small className="pj-bonus">Peserta ke-{o.urutan}, dapat medali</small>}</> : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small">Kode tiket dibuat otomatis setelah pembayaran lunas. Sertifikat dan medali untuk {PARTYRUN_BONUS} peserta pertama yang lunas dari seluruh penjualan.</p>
      </main>
    </div>
  );
}
