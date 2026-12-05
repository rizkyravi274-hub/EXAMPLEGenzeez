import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import AuthForm, { Field } from "./AuthForm.jsx";
import { api, bacaRef, Link, navigate, useAuth } from "../lib/core.jsx";
import { LOMBA, TIKET, PRODUK, MAKS_TIKET, FUNRUN, LOMBA_DIBUKA, PARTYRUN_BONUS, rp } from "../data/katalog.js";

const METODE = [
  { id: "qris", nama: "QRIS", ket: "Scan dari m-banking atau e-wallet apa pun", ic: "qr" },
  { id: "credit_card", nama: "Kartu kredit/debit", ket: "Visa, Mastercard, JCB", ic: "card" },
  { id: "bank_transfer", nama: "Virtual Account", ket: "BCA, BNI, BRI, Mandiri, Permata", ic: "bank" },
  { id: "gopay", nama: "GoPay", ket: "Langsung dari aplikasi Gojek", ic: "wallet" },
  { id: "shopeepay", nama: "ShopeePay", ket: "Langsung dari aplikasi Shopee", ic: "wallet" },
  { id: "cstore", nama: "Gerai retail", ket: "Alfamart, Indomaret", ic: "store" },
];

let snapPromise;
export function muatSnap(cfg) {
  if (window.snap) return Promise.resolve();
  snapPromise ||= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = (cfg.isProduction ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com") + "/snap/snap.js";
    s.dataset.clientKey = cfg.clientKey;
    s.onload = ok;
    s.onerror = () => { snapPromise = null; no(new Error("Gagal memuat halaman pembayaran. Periksa koneksi.")); };
    document.body.appendChild(s);
  });
  return snapPromise;
}

function useFocusTrap(ref, onClose) {
  useEffect(() => {
    const prev = document.activeElement;
    const el = ref.current;
    el?.querySelector("button, [href], input, select")?.focus();
    document.body.classList.add("lock");
    const k = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !el) return;
      const f = [...el.querySelectorAll("button:not([disabled]), [href], input:not([disabled]), select, textarea")].filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); document.body.classList.remove("lock"); prev?.focus?.(); };
  }, [ref, onClose]);
}

const LANGKAH = ["Pilih", "Akun", "Bayar"];

export default function Checkout({ pilih, onClose }) {
  const { user } = useAuth();
  const box = useRef(null);
  useFocusTrap(box, onClose);

  const [id, setId] = useState(pilih && PRODUK[pilih] && PRODUK[pilih].tersedia !== false ? pilih : "reguler");
  // Jendela checkout hanya menampilkan satu jenis pembelian supaya tidak membingungkan:
  // EduRun saja, tiket konser saja, atau pendaftaran lomba saja.
  // "pilih" = dibuka dari tombol umum (mis. "Beli tiket" di header): tanya dulu EduRun atau konser
  const [jenis, setJenis] = useState(() => (pilih === "pilih" ? "pilih" : id === "funrun" ? "partyrun" : PRODUK[id]?.grup === "tiket" ? "konser" : "lomba"));
  const pilihJenis = (j) => { setJenis(j); setId(j === "partyrun" ? "funrun" : "reguler"); };
  const [qty, setQty] = useState(1);
  const [sekolah, setSekolah] = useState("");
  const [asal, setAsal] = useState("umum"); // umum | sekolah
  const [penjual, setPenjual] = useState(null);
  const ref = bacaRef();
  useEffect(() => { if (ref) api("/ref/" + ref).then(setPenjual).catch(() => setPenjual(null)); }, [ref]);
  const [setuju, setSetuju] = useState(false);
  const [step, setStep] = useState("pilih"); // pilih | akun | bayar | demo | cek | selesai | menunggu
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);

  const p = PRODUK[id];
  const lomba = p.grup === "lomba";
  const jumlah = lomba ? 1 : qty;
  const total = p.harga * jumlah;
  const idxLangkah = step === "pilih" ? 0 : step === "akun" ? 1 : 2;

  const party = id === "funrun";
  const butuhSekolah = party ? asal === "sekolah" : lomba;
  const lanjut = (e) => {
    e?.preventDefault();
    if (butuhSekolah && !sekolah.trim()) return setErr(party ? "Isi nama sekolah." : "Isi asal sekolah atau nama tim.");
    setErr("");
    setStep(user ? "bayar" : "akun");
  };

  // Pantau status pesanan secara langsung sampai lunas, kedaluwarsa, atau gagal.
  // Pesanan hanya berubah lunas setelah server menerima konfirmasi pembayaran.
  const pantau = useRef(0);
  useEffect(() => () => { pantau.current = -1; }, []);
  const cekLunas = (oid) => {
    const giliran = ++pantau.current;
    const tick = async () => {
      if (pantau.current !== giliran) return;
      try {
        const o = await api("/order/" + oid);
        if (o.status === "paid") { setOrder(o); setStep("selesai"); return; }
        if (o.status === "expired" || o.status === "failed") { setOrder(o); setErr("Pesanan " + oid + (o.status === "expired" ? " kedaluwarsa." : " gagal dibayar.")); setStep("menunggu"); return; }
      } catch { /* coba lagi */ }
      setTimeout(tick, 3000);
    };
    tick();
  };

  const bayar = async (e) => {
    e.preventDefault();
    if (!setuju) return setErr("Centang persetujuan untuk melanjutkan.");
    setErr(""); setBusy(true);
    try {
      const cfg = await api("/config");
      const d = await api("/checkout", { method: "POST", body: { produk: id, qty: jumlah, sekolah, asal: party ? asal : lomba ? "sekolah" : "umum", setuju, ref } });
      if (d.demo) { setOrder({ id: d.orderId, total: d.total }); setStep("demo"); cekLunas(d.orderId); return; }
      await muatSnap(cfg);
      window.snap.pay(d.token, {
        onSuccess: () => { setStep("cek"); cekLunas(d.orderId); },
        onPending: () => { setOrder({ id: d.orderId }); setStep("menunggu"); cekLunas(d.orderId); },
        onError: () => setErr("Pembayaran gagal. Coba metode lain."),
        onClose: () => setErr("Jendela pembayaran ditutup. Pesanan " + d.orderId + " tersimpan; Anda bisa melanjutkan dari halaman Akun."),
      });
    } catch (ex) {
      if (ex.status === 401) setStep("akun");
      setErr(ex.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="sheet-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" ref={box} role="dialog" aria-modal="true" aria-labelledby="co-title">
        <div className="sheet-head">
          <h2 id="co-title">{jenis === "pilih" ? "Beli tiket" : jenis === "partyrun" ? "Tiket EduRun" : jenis === "lomba" ? "Daftar lomba" : "Tiket konser"}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup"><Icon name="x" /></button>
        </div>

        {jenis !== "pilih" && ["pilih", "akun", "bayar"].includes(step) && (
          <ol className="steps" aria-label="Langkah">
            {LANGKAH.map((l, i) => (
              <li key={l} className={i < idxLangkah ? "done" : i === idxLangkah ? "now" : ""} aria-current={i === idxLangkah ? "step" : undefined}>
                <span>{i < idxLangkah ? <Icon name="check" size={14} /> : i + 1}</span>{l}
              </li>
            ))}
          </ol>
        )}

        <div className="sheet-body">
          {jenis === "pilih" && (
            <div className="stack">
              <p className="muted">Mau beli tiket yang mana?</p>
              <div className="jenis-grid">
                <button type="button" className="jenis-opt c-oranye" onClick={() => pilihJenis("partyrun")}>
                  <span className="jenis-ic"><Icon name="ticket" size={26} /></span>
                  <b>Tiket EduRun</b>
                  <span>Minggu, 2 Mei, 06.00 WIB</span>
                  <small>Soft drink + apel; sertifikat dan medali untuk {PARTYRUN_BONUS} peserta pertama</small>
                  <strong>{rp(FUNRUN.harga)}</strong>
                </button>
                <button type="button" className="jenis-opt c-nila" onClick={() => pilihJenis("konser")}>
                  <span className="jenis-ic"><Icon name="music" size={26} /></span>
                  <b>Tiket konser</b>
                  <span>Minggu, 2 Mei, 19.00 WIB</span>
                  <small>Early Bird, Reguler, atau VIP</small>
                  <strong>mulai {rp(Math.min(...TIKET.map((t) => t.harga)))}</strong>
                </button>
              </div>
            </div>
          )}

          {jenis !== "pilih" && step === "pilih" && (
            <form onSubmit={lanjut} className="stack">
              {jenis === "konser" && <fieldset className="pick">
                <legend>Tiket konser &amp; festival, 2 Mei 19.00 WIB</legend>
                {TIKET.map((t) => (
                  <label key={t.id} className={"pick-opt" + (id === t.id ? " on" : "")}>
                    <input type="radio" name="produk" value={t.id} checked={id === t.id} onChange={() => setId(t.id)} />
                    <span className="pick-name">{t.nama}<small>{t.fitur.slice(0, 2).join(", ")}</small></span>
                    <span className="pick-price">{rp(t.harga)}</span>
                  </label>
                ))}
              </fieldset>}
              {jenis === "partyrun" && <fieldset className="pick">
                <legend>Acara puncak, 2 Mei 06.00 WIB</legend>
                <label className={"pick-opt c-" + FUNRUN.warna + (id === FUNRUN.id ? " on" : "")}>
                  <input type="radio" name="produk" value={FUNRUN.id} checked={id === FUNRUN.id} onChange={() => setId(FUNRUN.id)} />
                  <span className="pick-name"><i className="dot" />{FUNRUN.nama}<small>Soft drink dan apel, sertifikat & medali untuk {PARTYRUN_BONUS} peserta pertama</small></span>
                  <span className="pick-price">{rp(FUNRUN.harga)}<small>/{FUNRUN.satuan}</small></span>
                </label>
              </fieldset>}
              {jenis === "lomba" && (LOMBA_DIBUKA ? <fieldset className="pick">
                <legend>Pendaftaran lomba</legend>
                {LOMBA.filter((l) => l.id !== "funrun").map((l) => (
                  <label key={l.id} className={"pick-opt c-" + l.warna + (id === l.id ? " on" : "")}>
                    <input type="radio" name="produk" value={l.id} checked={id === l.id} onChange={() => setId(l.id)} />
                    <span className="pick-name"><i className="dot" />{l.nama}<small>{l.tgl}</small></span>
                    <span className="pick-price">{rp(l.harga)}<small>/{l.satuan}</small></span>
                  </label>
                ))}
              </fieldset> : <p className="pick-soon">Pendaftaran lomba segera dibuka.</p>)}

              {party && (
                <fieldset className="seg-asal">
                  <legend>Kamu mendaftar sebagai</legend>
                  <div className="seg" role="radiogroup">
                    {[["umum", "Umum"], ["sekolah", "Dari sekolah"]].map(([v, t]) => (
                      <button key={v} type="button" role="radio" aria-checked={asal === v} aria-selected={asal === v} onClick={() => { setAsal(v); setErr(""); }}>{t}</button>
                    ))}
                  </div>
                </fieldset>
              )}
              {butuhSekolah && (
                <Field label={party ? "Nama sekolah" : "Asal sekolah / nama tim"} id="co-sekolah" error={err && !sekolah.trim() ? err : ""}>
                  <input id="co-sekolah" value={sekolah} onChange={(e) => setSekolah(e.target.value)} autoComplete="organization" placeholder="mis. SMAN 5 Kota Bengkulu" />
                </Field>
              )}
              {penjual && <p className="via"><Icon name="users" size={16} />Dibeli lewat penjual: <b>{penjual.nama}</b></p>}
              {lomba ? null : (
                <div className="qty-row">
                  <span id="qty-l">Jumlah tiket</span>
                  <div className="stepper" role="group" aria-labelledby="qty-l">
                    <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Kurangi"><Icon name="minus" size={18} /></button>
                    <output aria-live="polite">{qty}</output>
                    <button type="button" onClick={() => setQty(Math.min(MAKS_TIKET, qty + 1))} disabled={qty >= MAKS_TIKET} aria-label="Tambah"><Icon name="plus" size={18} /></button>
                  </div>
                </div>
              )}
              <div className="sheet-foot">
                <div className="total"><span>Total</span><b>{rp(total)}</b></div>
                <span className="row">
                  {pilih === "pilih" && <button type="button" className="btn ghost" onClick={() => setJenis("pilih")}><Icon name="back" size={18} /> Ganti</button>}
                  <button className="btn">Lanjut <Icon name="arrow" size={18} /></button>
                </span>
              </div>
            </form>
          )}

          {step === "akun" && (
            <div className="stack">
              <p className="muted">Masuk atau buat akun dulu supaya e-ticket tersimpan dan bisa dibuka kapan saja.</p>
              <AuthForm initial="daftar" compact onDone={() => { setErr(""); setStep("bayar"); }} />
              <button className="linkish" onClick={() => setStep("pilih")}><Icon name="back" size={16} /> Ubah pilihan</button>
            </div>
          )}

          {step === "bayar" && user && (
            <form onSubmit={bayar} className="stack">
              <dl className="receipt">
                <div><dt>Item</dt><dd>{p.nama}</dd></div>
                {!lomba && <div><dt>Jumlah</dt><dd>{jumlah} × {rp(p.harga)}</dd></div>}
                {party && <div><dt>Asal</dt><dd>{asal === "sekolah" ? sekolah : "Umum"}</dd></div>}
                {lomba && !party && <div><dt>Sekolah / tim</dt><dd>{sekolah}</dd></div>}
                {penjual && <div><dt>Penjual</dt><dd>{penjual.nama}</dd></div>}
                <div><dt>Atas nama</dt><dd>{user.nama}</dd></div>
                <div><dt>Kontak</dt><dd>{user.email}, +{user.hp}</dd></div>
                <div><dt>Biaya layanan</dt><dd>Rp 0</dd></div>
                <div className="sum"><dt>Total bayar</dt><dd>{rp(total)}</dd></div>
              </dl>
              <div className="methods" aria-label="Metode pembayaran yang tersedia">
                <p>Pilih metode di langkah berikutnya:</p>
                <ul>{METODE.map((m) => <li key={m.id}><Icon name={m.ic} size={16} />{m.nama}</li>)}</ul>
              </div>
              <label className="check">
                <input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} />
                <span>Saya sudah membaca <Link to="/syarat" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/refund" target="_blank">Kebijakan Refund</Link>. Tiket yang sudah dibayar tidak bisa dikembalikan, kecuali acara dibatalkan.</span>
              </label>
              {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}
              <div className="sheet-foot">
                <button type="button" className="btn ghost" onClick={() => setStep("pilih")}><Icon name="back" size={18} /> Ubah</button>
                <button className="btn" disabled={busy}><Icon name="lock" size={18} />{busy ? "Menyiapkan…" : "Bayar " + rp(total)}</button>
              </div>
              <p className="secure"><Icon name="shield" size={16} /> Pembayaran terenkripsi oleh Midtrans. Kami tidak menyimpan data kartu Anda. QR masuk acara baru terbit setelah pembayaran lunas.</p>
            </form>
          )}

          {step === "demo" && order && (
            <div className="stack">
              <p className="demo-flag"><Icon name="info" size={18} /> Mode demo: kunci Midtrans belum diisi. Pembayaran disimulasikan di halaman terpisah, tidak ada uang yang berpindah.</p>
              <div className="result wait-pay" aria-live="polite">
                <div className="spinner" aria-hidden="true" />
                <h3>Menunggu pembayaran</h3>
                <p className="order-id">{order.id}</p>
                <p className="muted">Status pesanan masih <b>menunggu bayar</b>. Halaman ini otomatis berubah begitu pembayaran diterima.</p>
              </div>
              <a className="btn block" href={"/simulasi-bayar/" + order.id} target="_blank" rel="noopener">Buka simulator pembayaran</a>
            </div>
          )}

          {step === "cek" && (
            <div className="result" aria-live="polite"><div className="spinner" aria-hidden="true" /><h3>Memeriksa pembayaran…</h3><p className="muted">Biasanya hanya beberapa detik.</p></div>
          )}

          {step === "selesai" && order && (
            <div className="result" aria-live="polite">
              <div className="ok-badge"><Icon name="check" size={28} /></div>
              <h3>Pembayaran berhasil</h3>
              <p className="muted">{order.item}{order.qty > 1 ? ` × ${order.qty}` : ""}, {order.metode}</p>
              <img src={order.qr} alt={"Kode QR e-ticket " + (order.kode || order.id)} width="220" height="220" className="qr" />
              <p className="kode-label">Kode tiket kamu</p>
              <p className="order-id">{order.kode || order.id}</p>
              {order.produk === "funrun" && (order.bonus
                ? <p className="bonus-ok"><Icon name="check" size={18} />Kamu peserta ke-{order.urutan}: dapat sertifikat dan medali.</p>
                : <p className="muted">Kamu peserta ke-{order.urutan}. Kuota sertifikat dan medali {PARTYRUN_BONUS} peserta pertama sudah habis.</p>)}
              <p className="muted">E-ticket tersimpan di akun Anda. Tunjukkan QR ini di pintu masuk Stadion Semarak.</p>
              <div className="row">
                <button className="btn ghost" onClick={onClose}>Tutup</button>
                <button className="btn" onClick={() => { onClose(); navigate("/akun"); }}>Lihat di Akun</button>
              </div>
            </div>
          )}

          {step === "menunggu" && order && (
            <div className="result" aria-live="polite">
              <div className="ok-badge wait"><Icon name="cal" size={26} /></div>
              <h3>Menunggu pembayaran</h3>
              <p className="muted">Pesanan <b>{order.id}</b> tersimpan dan belum lunas. Selesaikan pembayaran dalam 24 jam; halaman ini dan halaman Akun berubah otomatis begitu pembayaran diterima.</p>
              {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}
              <button className="btn" onClick={() => { onClose(); navigate("/akun"); }}>Buka Akun</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
