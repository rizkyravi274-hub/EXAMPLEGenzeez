import { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import { api, Link, useAuth } from "../lib/core.jsx";
import { rp } from "../data/katalog.js";

/* Simulator pembayaran untuk MODE DEMO saja (kunci Midtrans belum diisi).
   Meniru halaman pembayaran: pesanan baru menjadi lunas setelah tombol "Bayar" di sini ditekan,
   sama seperti di Midtrans pesanan baru lunas setelah pembeli benar-benar membayar.
   Begitu kunci Midtrans diisi, server menolak simulasi ini. */
const METODE = [["qris", "QRIS"], ["bank_transfer", "Virtual Account"], ["gopay", "GoPay"], ["shopeepay", "ShopeePay"]];

export default function Simulasi({ id }) {
  const { user } = useAuth();
  const [o, setO] = useState(null);
  const [m, setM] = useState("qris");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) api("/order/" + id).then(setO).catch((e) => setErr(e.message)); }, [id, user]);

  const bayar = async () => {
    setBusy(true); setErr("");
    try {
      await api("/demo/bayar/" + id, { method: "POST", body: { metode: m } });
      setO(await api("/order/" + id));
    } catch (e) { setErr(e.status === 404 ? "Simulator hanya tersedia di mode demo." : e.message); } finally { setBusy(false); }
  };

  return (
    <div className="sec sim">
      <div className="form-card stack">
        <p className="demo-flag"><Icon name="info" size={18} /> Simulator pembayaran (mode demo). Tidak ada uang yang berpindah.</p>
        {!user && <p>Masuk dulu dengan akun yang membuat pesanan. <Link to="/masuk">Masuk</Link></p>}
        {err && <p className="form-err" role="alert"><Icon name="info" size={18} />{err}</p>}
        {o && (
          <>
            <dl className="receipt">
              <div><dt>Pesanan</dt><dd>{o.id}</dd></div>
              <div><dt>Item</dt><dd>{o.item}{o.qty > 1 ? " × " + o.qty : ""}</dd></div>
              <div className="sum"><dt>Tagihan</dt><dd>{rp(o.total)}</dd></div>
              <div><dt>Status</dt><dd>{o.status === "paid" ? "Lunas" : o.status === "pending" ? "Menunggu bayar" : o.status}</dd></div>
            </dl>
            {o.status === "pending" ? (
              <>
                <fieldset className="choice">
                  <legend>Bayar dengan</legend>
                  <div className="choice-row">
                    {METODE.map(([v, t]) => (
                      <label key={v} className={m === v ? "on" : ""}><input type="radio" name="m" checked={m === v} onChange={() => setM(v)} />{t}</label>
                    ))}
                  </div>
                </fieldset>
                <button className="btn lg block" onClick={bayar} disabled={busy}>{busy ? "Memproses…" : "Bayar " + rp(o.total)}</button>
              </>
            ) : (
              <p className="bonus-ok"><Icon name="check" size={18} />Pembayaran diterima. Kembali ke tab sebelumnya: statusnya sudah berubah lunas.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
