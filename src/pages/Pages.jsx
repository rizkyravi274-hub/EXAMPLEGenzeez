import { useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon.jsx";
import AuthForm, { Field } from "../components/AuthForm.jsx";
import { muatSnap } from "../components/Checkout.jsx";
import { RafflesiaMark } from "../components/Rafflesia.jsx";
import { api, fmtTanggal, Link, navigate, useAuth, useCheckout } from "../lib/core.jsx";
import { FAQ, KATEGORI_ADUAN, KATEGORI_DUKUNGAN, LEGAL } from "../data/konten.js";
import { PENYELENGGARA as P, waLink } from "../data/kontak.js";
import { rp } from "../data/katalog.js";

function PageHead({ title, lead, children }) {
  return (
    <div className="page-head">
      <div className="sec">
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
        {children}
      </div>
    </div>
  );
}

/* ---------------- Masuk / Daftar ---------------- */
export function Masuk({ mode = "masuk" }) {
  const { user } = useAuth();
  useEffect(() => { if (user) navigate("/akun", { replace: true }); }, [user]);
  return (
    <div className="auth-page">
      <div className="auth-art" aria-hidden="true"><RafflesiaMark size={220} /></div>
      <div className="auth-card">
        <h1>{mode === "daftar" ? "Buat akun" : "Masuk ke akun"}</h1>
        <p className="muted">Satu akun untuk membeli tiket, mendaftar lomba, dan menyimpan e-ticket.</p>
        <AuthForm initial={mode} onDone={() => navigate("/akun")} />
      </div>
    </div>
  );
}

/* ---------------- Akun ---------------- */
const STATUS = { pending: ["Menunggu bayar", "wait"], paid: ["Lunas", "ok"], expired: ["Kedaluwarsa", "off"], failed: ["Gagal", "off"], refunded: ["Dana dikembalikan", "off"] };
const STATUS_ADUAN = { diterima: "Diterima", diproses: "Diproses", selesai: "Selesai" };

export function Akun() {
  const { user, keluar, setUser } = useAuth();
  const buy = useCheckout();
  const [orders, setOrders] = useState(null);
  const [aduan, setAduan] = useState([]);
  const [buka, setBuka] = useState(null);
  const [hapus, setHapus] = useState({ open: false, pw: "", err: "", busy: false });

  const [bayar, setBayar] = useState({ id: null, err: "" });
  const muatPesanan = () => api("/me/pesanan").then(setOrders).catch(() => setOrders((o) => o || []));

  // Lanjutkan pembayaran pesanan yang masih menunggu, memakai jendela Midtrans yang sama
  const lanjutBayar = async (o) => {
    setBayar({ id: o.id, err: "" });
    const cek = async (n = 0) => {
      const x = await api("/order/" + o.id).catch(() => null);
      if (x?.status !== "pending" || n >= 60) { await muatPesanan(); setBayar({ id: null, err: "" }); return; }
      setTimeout(() => cek(n + 1), 2500);
    };
    try {
      const d = await api("/order/" + o.id + "/bayar", { method: "POST" });
      if (d.demo) { window.open("/simulasi-bayar/" + o.id, "_blank", "noopener"); return cek(); }
      await muatSnap(await api("/config"));
      window.snap.pay(d.token, {
        onSuccess: () => cek(),
        onPending: () => { setBayar({ id: null, err: "" }); muatPesanan(); },
        onError: () => setBayar({ id: null, err: "Pembayaran gagal. Coba metode lain." }),
        onClose: () => setBayar({ id: null, err: "" }),
      });
    } catch (ex) { setBayar({ id: null, err: ex.message }); muatPesanan(); }
  };

  useEffect(() => {
    if (user === null) navigate("/masuk", { replace: true });
    if (!user) return;
    api("/me/pesanan").then(setOrders).catch(() => setOrders([]));
    api("/me/aduan").then(setAduan).catch(() => {});
  }, [user]);

  // Status pesanan yang masih menunggu diperbarui otomatis tiap 5 detik
  const adaMenunggu = orders?.some((o) => o.status === "pending");
  useEffect(() => {
    if (!adaMenunggu) return;
    const t = setInterval(() => api("/me/pesanan").then(setOrders).catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [adaMenunggu]);

  if (!user) return <div className="sec"><p className="muted">Memuat…</p></div>;

  const hapusAkun = async (e) => {
    e.preventDefault();
    setHapus((h) => ({ ...h, busy: true, err: "" }));
    try {
      await api("/me", { method: "DELETE", body: { password: hapus.pw } });
      setUser(null);
      navigate("/");
    } catch (ex) { setHapus((h) => ({ ...h, busy: false, err: ex.message })); }
  };

  return (
    <>
      <PageHead title={"Halo, " + user.nama.split(" ")[0]} lead="E-ticket, pesanan, dan aduan Anda ada di sini. QR masuk muncul setelah pesanan lunas.">
        <dl className="profile">
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Nomor HP</dt><dd>+{user.hp}</dd></div>
          {user.dibuat && <div><dt>Bergabung</dt><dd>{fmtTanggal(user.dibuat)}</dd></div>}
        </dl>
      </PageHead>

      <section className="sec" aria-labelledby="ps-t">
        <div className="sec-row">
          <h2 id="ps-t">Pesanan &amp; e-ticket</h2>
          <button className="btn sm" onClick={() => buy()}>Beli lagi</button>
        </div>
        {orders === null ? <p className="muted">Memuat pesanan…</p> : orders.length === 0 ? (
          <div className="empty">
            <RafflesiaMark size={64} />
            <p>Belum ada pesanan. Tiket konser mulai {rp(35000)}.</p>
            <button className="btn" onClick={() => buy()}>Pilih tiket atau lomba</button>
          </div>
        ) : (
          <ul className="orders">
            {bayar.err && <li className="form-err" role="alert"><Icon name="info" size={18} />{bayar.err}</li>}
            {orders.map((o) => {
              const [lbl, cls] = STATUS[o.status] || [o.status, ""];
              return (
                <li key={o.id} className="order">
                  <div className="order-main">
                    <p className="order-item">{o.item}{o.qty > 1 && ` × ${o.qty}`}</p>
                    <p className="muted">{o.kode ? <b className="kode-inline">{o.kode}</b> : o.id}, {fmtTanggal(o.dibuat)}, {o.asal === "sekolah" ? o.sekolah : "Umum"}</p>
                  </div>
                  <p className="order-total">{rp(o.total)}</p>
                  <span className={"pill " + cls}>{lbl}{o.hadir && ", sudah check-in"}</span>
                  {o.status === "pending" && (
                    <button className="btn sm" disabled={bayar.id === o.id} onClick={() => lanjutBayar(o)}>
                      {bayar.id === o.id ? "Memproses…" : "Lanjutkan bayar"}
                    </button>
                  )}
                  {o.qr && (
                    <button className="btn ghost sm" aria-expanded={buka === o.id} onClick={() => setBuka(buka === o.id ? null : o.id)}>
                      <Icon name="qr" size={18} />{buka === o.id ? "Tutup" : "E-ticket"}
                    </button>
                  )}
                  {buka === o.id && o.qr && (
                    <div className="eticket">
                      <img src={o.qr} alt={"Kode QR e-ticket " + o.id} width="200" height="200" />
                      <div>
                        <p className="order-item">{o.item}</p>
                        <p className="order-id">{o.kode || o.id}</p>
                        <p>Berlaku untuk {o.qty} orang, {o.metode}</p>
                        {o.produk === "funrun" && <p>{o.bonus ? `Peserta ke-${o.urutan}: dapat sertifikat dan medali.` : `Peserta ke-${o.urutan}.`} Soft drink dan apel diambil di area start.</p>}
                        <p className="muted">Tunjukkan QR di pintu masuk Stadion Semarak. Jangan bagikan ke orang lain.</p>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="sec" aria-labelledby="ad-t">
        <div className="sec-row">
          <h2 id="ad-t">Aduan &amp; bantuan</h2>
          <Link to="/bantuan#aduan" className="btn ghost sm">Ajukan aduan</Link>
        </div>
        {aduan.length === 0 ? <p className="muted">Belum ada aduan. Semoga lancar terus.</p> : (
          <ul className="orders">
            {aduan.map((a) => (
              <li key={a.kode} className="order">
                <div className="order-main">
                  <p className="order-item">{a.kategori}</p>
                  <p className="muted">{a.kode}, {fmtTanggal(a.dibuat)}</p>
                  {a.balasan && <p className="reply"><b>Balasan panitia:</b> {a.balasan}</p>}
                </div>
                <span className={"pill " + (a.status === "selesai" ? "ok" : "wait")}>{STATUS_ADUAN[a.status] || a.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="sec privacy-box" aria-labelledby="pv-t">
        <h2 id="pv-t">Data &amp; privasi</h2>
        <p className="muted">Sesuai UU Pelindungan Data Pribadi, Anda berhak mengunduh dan menghapus data Anda kapan saja.</p>
        <div className="row">
          <a className="btn ghost" href="/api/me/ekspor"><Icon name="download" size={18} />Unduh data saya</a>
          <button className="btn ghost" onClick={keluar}><Icon name="logout" size={18} />Keluar</button>
          <button className="btn danger" onClick={() => setHapus({ ...hapus, open: !hapus.open })} aria-expanded={hapus.open}><Icon name="trash" size={18} />Hapus akun</button>
        </div>
        {hapus.open && (
          <form className="danger-zone" onSubmit={hapusAkun}>
            <p><b>Akun dan data pribadi Anda akan dihapus permanen.</b> E-ticket yang belum dipakai ikut hangus. Catatan transaksi lunas disimpan tanpa nama untuk pembukuan.</p>
            <Field label="Ketik kata sandi untuk konfirmasi" id="del-pw" error={hapus.err}>
              <input id="del-pw" type="password" autoComplete="current-password" value={hapus.pw} onChange={(e) => setHapus({ ...hapus, pw: e.target.value })} />
            </Field>
            <button className="btn danger" disabled={!hapus.pw || hapus.busy}>{hapus.busy ? "Menghapus…" : "Ya, hapus akun saya"}</button>
          </form>
        )}
      </section>
    </>
  );
}

/* ---------------- Pusat Bantuan ---------------- */
function FormTiket({ jenis, kategoriList, initKategori }) {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [f, setF] = useState({ kategori: initKategori || kategoriList[0], nama: "", email: "", hp: "", order_id: "", pesan: "" });
  const [err, setErr] = useState({});
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) api("/me/pesanan").then(setOrders).catch(() => {}); }, [user]);
  useEffect(() => { if (initKategori) setF((x) => ({ ...x, kategori: initKategori })); }, [initKategori]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const kirim = async (e) => {
    e.preventDefault();
    setBusy(true); setErr({});
    try {
      const d = await api("/aduan", { method: "POST", body: { ...f, jenis } });
      setDone(d.kode);
    } catch (ex) { setErr({ [ex.field || "form"]: ex.message }); } finally { setBusy(false); }
  };

  if (done) return (
    <div className="result">
      <div className="ok-badge"><Icon name="check" size={28} /></div>
      <h3>Terkirim. Kode tiket Anda:</h3>
      <p className="order-id">{done}</p>
      <p className="muted">Simpan kode ini untuk melacak status. Kami membalas ke email Anda paling lambat 3 hari kerja{jenis === "aduan" ? "; aduan pembayaran diprioritaskan dalam 1×24 jam kerja" : ""}.</p>
      <button className="btn ghost" onClick={() => { setDone(null); setF({ ...f, pesan: "" }); }}>Kirim yang lain</button>
    </div>
  );

  const id = (k) => jenis + "-" + k;
  return (
    <form className="stack" onSubmit={kirim} noValidate>
      <Field label="Kategori" id={id("kat")}>
        <select id={id("kat")} value={f.kategori} onChange={set("kategori")}>{kategoriList.map((k) => <option key={k}>{k}</option>)}</select>
      </Field>
      {!user && (
        <div className="grid2">
          <Field label="Nama" id={id("nama")} error={err.nama}><input id={id("nama")} autoComplete="name" value={f.nama} onChange={set("nama")} /></Field>
          <Field label="Email untuk balasan" id={id("email")} error={err.email}><input id={id("email")} type="email" autoComplete="email" value={f.email} onChange={set("email")} /></Field>
          <Field label="Nomor HP (opsional)" id={id("hp")}><input id={id("hp")} type="tel" inputMode="tel" autoComplete="tel" value={f.hp} onChange={set("hp")} /></Field>
        </div>
      )}
      {jenis === "aduan" && (
        <Field label="Nomor pesanan (jika terkait)" id={id("order")}>
          {orders.length ? (
            <select id={id("order")} value={f.order_id} onChange={set("order_id")}>
              <option value="">Tidak terkait pesanan</option>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.id}: {o.item}</option>)}
            </select>
          ) : <input id={id("order")} placeholder="GZ27-…" value={f.order_id} onChange={set("order_id")} />}
        </Field>
      )}
      <Field label={jenis === "aduan" ? "Ceritakan masalahnya" : "Pesan"} id={id("pesan")} error={err.pesan} hint="Sertakan waktu kejadian dan langkah yang sudah dicoba.">
        <textarea id={id("pesan")} rows="5" maxLength="3000" value={f.pesan} onChange={set("pesan")} />
      </Field>
      {err.form && <p className="form-err" role="alert"><Icon name="info" size={18} />{err.form}</p>}
      {user && <p className="muted small">Dikirim sebagai {user.nama} ({user.email}).</p>}
      <button className="btn" disabled={busy}>{busy ? "Mengirim…" : jenis === "aduan" ? "Kirim aduan" : "Kirim pesan"}</button>
      <p className="muted small">Data di formulir ini hanya dipakai untuk menangani pesan Anda. <Link to="/privasi">Kebijakan Privasi</Link></p>
    </form>
  );
}

function Lacak() {
  const [f, setF] = useState({ kode: "", email: "" });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const cari = async (e) => {
    e.preventDefault(); setErr(""); setRes(null);
    try { setRes(await api(`/aduan/${encodeURIComponent(f.kode.trim())}?email=${encodeURIComponent(f.email.trim())}`)); }
    catch (ex) { setErr(ex.message); }
  };
  return (
    <form className="lacak" onSubmit={cari}>
      <Field label="Kode tiket" id="lc-kode"><input id="lc-kode" placeholder="ADU-XXXXXX" value={f.kode} onChange={(e) => setF({ ...f, kode: e.target.value })} required /></Field>
      <Field label="Email" id="lc-email"><input id="lc-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
      <button className="btn ghost"><Icon name="search" size={18} />Lacak</button>
      {err && <p className="form-err" role="alert">{err}</p>}
      {res && (
        <div className="lacak-res" aria-live="polite">
          <span className={"pill " + (res.status === "selesai" ? "ok" : "wait")}>{STATUS_ADUAN[res.status]}</span>
          <p><b>{res.kategori}</b>, dikirim {fmtTanggal(res.dibuat)}</p>
          {res.balasan && <p className="reply"><b>Balasan:</b> {res.balasan}</p>}
        </div>
      )}
    </form>
  );
}

export function Bantuan() {
  const q = new URLSearchParams(window.location.search);
  const [cari, setCari] = useState("");
  const [buka, setBuka] = useState(-1);
  const wa = waLink("Halo panitia Student Fest 2027, saya butuh bantuan.");
  const hasil = useMemo(() => {
    const s = cari.trim().toLowerCase();
    return s ? FAQ.filter((f) => (f.q + " " + f.a).toLowerCase().includes(s)) : FAQ;
  }, [cari]);
  const grup = [...new Set(hasil.map((f) => f.k))];

  return (
    <>
      <PageHead title="Pusat Bantuan" lead="Cari jawaban, ajukan aduan, atau hubungi tim dukungan. Kami membalas paling lambat 3 hari kerja.">
        <div className="help-search">
          <Icon name="search" size={20} />
          <input type="search" aria-label="Cari di pertanyaan umum" placeholder="Cari: refund, QRIS, e-ticket, LCC, bazar…" value={cari} onChange={(e) => { setCari(e.target.value); setBuka(-1); }} />
        </div>
        <nav className="help-jump" aria-label="Bagian pusat bantuan">
          <a href="#faq"><Icon name="help" size={18} />Pertanyaan umum</a>
          <a href="#aduan"><Icon name="flag" size={18} />Ajukan aduan</a>
          <a href="#dukungan"><Icon name="chat" size={18} />Dukungan</a>
          <a href="#lacak"><Icon name="search" size={18} />Lacak tiket</a>
        </nav>
      </PageHead>

      <section id="faq" className="sec" aria-labelledby="faq-t">
        <h2 id="faq-t">Pertanyaan umum</h2>
        {hasil.length === 0 && <p className="muted">Tidak ada yang cocok dengan “{cari}”. Coba kata lain, atau ajukan pertanyaan lewat formulir di bawah.</p>}
        {grup.map((g) => (
          <div key={g} className="faq-group">
            <h3 className="faq-k">{g}</h3>
            <div className="faq">
              {hasil.filter((f) => f.k === g).map((f) => {
                const i = FAQ.indexOf(f);
                return (
                  <div key={f.q} className={"faq-item" + (buka === i ? " on" : "")}>
                    <h4><button aria-expanded={buka === i} aria-controls={"hf-" + i} onClick={() => setBuka(buka === i ? -1 : i)}>{f.q}<Icon name="plus" size={20} className="faq-ic" /></button></h4>
                    <div id={"hf-" + i} className="faq-a" hidden={buka !== i}><p>{f.a}</p></div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section id="aduan" className="help-field c-oranye" aria-labelledby="adu-t">
        <div className="sec help-split">
          <div>
            <h2 id="adu-t">Ajukan aduan</h2>
            <p className="lead">Masalah pembayaran, tiket, pelayanan panitia, atau keselamatan? Setiap aduan mendapat kode tiket dan ditangani orang sungguhan.</p>
            <ul className="promise">
              <li><Icon name="check" size={18} />Pembayaran: ditanggapi dalam 1×24 jam kerja</li>
              <li><Icon name="check" size={18} />Lainnya: paling lambat 3 hari kerja</li>
              <li><Icon name="check" size={18} />Bisa dilacak dengan kode tiket</li>
            </ul>
          </div>
          <div className="form-card"><FormTiket jenis="aduan" kategoriList={KATEGORI_ADUAN} /></div>
        </div>
      </section>

      <section id="dukungan" className="help-field c-hijau" aria-labelledby="dk-t">
        <div className="sec help-split">
          <div>
            <h2 id="dk-t">Dukungan</h2>
            <p className="lead">Butuh akses kursi roda, mendaftarkan rombongan sekolah, kerja sama sponsor, atau ingin jadi relawan? Ceritakan di sini.</p>
            <ul className="contact-list">
              <li><Icon name="mail" size={18} /><span>{P.email}</span></li>
              <li><Icon name="wa" size={18} />{wa ? <a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp {P.waTampil}</a> : <span>WhatsApp {P.waTampil}</span>}</li>
              <li><Icon name="cal" size={18} /><span>{P.jamLayanan}</span></li>
            </ul>
          </div>
          <div className="form-card"><FormTiket jenis="dukungan" kategoriList={KATEGORI_DUKUNGAN} initKategori={q.get("jenis") === "dukungan" ? q.get("kategori") : undefined} /></div>
        </div>
      </section>

      <section id="lacak" className="sec" aria-labelledby="lc-t">
        <h2 id="lc-t">Lacak tiket bantuan</h2>
        <p className="lead">Masukkan kode tiket (ADU-, DUK-, atau BNT-) dan email yang dipakai saat mengirim.</p>
        <Lacak />
      </section>
    </>
  );
}

/* ---------------- Dokumen hukum ---------------- */
export function Legal({ doc }) {
  const d = LEGAL[doc];
  return (
    <>
      <PageHead title={d.judul} lead={d.ringkas}>
        <nav className="legal-nav" aria-label="Dokumen hukum">
          {Object.entries(LEGAL).map(([k, v]) => <Link key={k} to={"/" + k} aria-current={k === doc ? "page" : undefined}>{v.judul}</Link>)}
        </nav>
      </PageHead>
      <article className="sec legal">
        <aside className="legal-toc" aria-label="Isi dokumen">
          <ol>{d.bagian.map(([h], i) => <li key={h}><a href={"#b" + i}>{h}</a></li>)}</ol>
        </aside>
        <div className="legal-body">
          {d.bagian.map(([h, t], i) => (
            <section key={h} id={"b" + i}><h2>{h}</h2><p>{t}</p></section>
          ))}
          <p className="muted small">Pertanyaan tentang dokumen ini? Hubungi {P.email} atau <Link to="/bantuan#dukungan">Pusat Bantuan</Link>.</p>
        </div>
      </article>
    </>
  );
}

export function NotFound() {
  return (
    <div className="sec notfound">
      <RafflesiaMark size={96} />
      <h1>Halaman tidak ditemukan</h1>
      <p className="lead">Tautannya mungkin salah atau halamannya sudah dipindah.</p>
      <Link to="/" className="btn">Kembali ke beranda</Link>
    </div>
  );
}
