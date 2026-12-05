import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { Field } from "../components/AuthForm.jsx";
import { Glyph } from "../components/Rafflesia.jsx";
import { api, Link } from "../lib/core.jsx";
import { BAZAR, rp } from "../data/katalog.js";
import { waLink } from "../data/kontak.js";

const KOSONG = { usaha: "", pemilik: "", hp: "", email: "", instagram: "", kategori: "", produk: "", setuju: false };

export default function Bazar() {
  const [f, setF] = useState(KOSONG);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
    if (err[k]) setErr(({ [k]: _, ...sisa }) => sisa); // pesan galat hilang begitu kolomnya diperbaiki
  };

  const paket = BAZAR.paket;
  const biaya = paket.harga;
  const wa = waLink("Halo panitia, saya mau tanya soal bazar Student Fest 2027.");

  const kirim = async (e) => {
    e.preventDefault();
    const v = {};
    if (f.usaha.trim().length < 2) v.usaha = "Isi nama usaha atau komunitas.";
    if (f.pemilik.trim().length < 2) v.pemilik = "Isi nama penanggung jawab.";
    if (f.hp.replace(/\D/g, "").length < 9) v.hp = "Isi nomor WhatsApp yang aktif.";
    if (!/^\S+@\S+\.\S{2,}$/.test(f.email)) v.email = "Format email belum benar.";
    if (!f.kategori) v.kategori = "Pilih satu kategori.";
    if (f.produk.trim().length < 10) v.produk = "Ceritakan apa yang dijual, minimal 10 karakter.";
    if (!f.setuju) v.setuju = "Centang untuk melanjutkan.";
    setErr(v);
    if (Object.keys(v).length) {
      document.getElementById("bz-" + Object.keys(v)[0])?.focus();
      return;
    }
    setBusy(true);
    try {
      setDone(await api("/bazar", { method: "POST", body: f }));
      window.scrollTo(0, 0);
    } catch (ex) { setErr({ [ex.field || "form"]: ex.message }); } finally { setBusy(false); }
  };

  const p = (k) => ({ id: "bz-" + k, "aria-invalid": !!err[k], "aria-describedby": err[k] ? `bz-${k}-err` : undefined });

  return (
    <>
      <div className="page-head bazar-head">
        <div className="sec">
          <Glyph name="bazar" size={56} />
          <h1>Daftar bazar</h1>
          <p className="lead">Satu ukuran stand, tenda 3 × 3 m dengan listrik sudah termasuk. Bazar buka {BAZAR.tgl}, setiap hari {BAZAR.jam}, di Stadion Semarak. Pendaftaran ditutup {BAZAR.batasDaftar}.</p>
        </div>
      </div>

      <div className="sec bazar-page">
        {done ? (
          <div className="form-card result" aria-live="polite">
            <div className="ok-badge"><Icon name="check" size={28} /></div>
            <h2>Pendaftaran bazar terkirim</h2>
            <p className="order-id">{done.kode}</p>
            <p className="muted">Simpan kode ini. Panitia memeriksa pendaftaran dan menghubungi Anda lewat WhatsApp paling lambat 3 hari kerja. Biaya stand {rp(done.biaya)} dibayar setelah slot dikonfirmasi.</p>
            <div className="row">
              <Link to="/" className="btn ghost">Kembali ke beranda</Link>
              <button className="btn" onClick={() => { setDone(null); setF(KOSONG); }}>Daftarkan stand lain</button>
            </div>
          </div>
        ) : (
          <form className="form-card stack bazar-form" onSubmit={kirim} noValidate>
            <fieldset className={"chips" + (err.kategori ? " has-err" : "")}>
              <legend>Kategori jualan</legend>
              <div>
                {BAZAR.kategori.map((k, i) => (
                  <label key={k} className={f.kategori === k ? "on" : ""}>
                    <input type="radio" name="kategori" value={k} id={i === 0 ? "bz-kategori" : undefined} checked={f.kategori === k} onChange={set("kategori")} />{k}
                  </label>
                ))}
              </div>
              {err.kategori && <p className="field-err" id="bz-kategori-err" role="alert">{err.kategori}</p>}
            </fieldset>

            <div className="grid2">
              <Field label="Nama usaha atau komunitas" id="bz-usaha" error={err.usaha}><input {...p("usaha")} autoComplete="organization" value={f.usaha} onChange={set("usaha")} placeholder="mis. Kopi Semarak" /></Field>
              <Field label="Nama penanggung jawab" id="bz-pemilik" error={err.pemilik}><input {...p("pemilik")} autoComplete="name" value={f.pemilik} onChange={set("pemilik")} /></Field>
              <Field label="Nomor WhatsApp" id="bz-hp" error={err.hp} hint="Panitia menghubungi lewat nomor ini.">
                <div className="input-prefix"><span>+62</span><input {...p("hp")} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="812 3456 7890" value={f.hp} onChange={set("hp")} /></div>
              </Field>
              <Field label="Email" id="bz-email" error={err.email}><input {...p("email")} type="email" autoComplete="email" value={f.email} onChange={set("email")} /></Field>
            </div>
            <Field label="Instagram usaha (opsional)" id="bz-instagram">
              <div className="input-prefix"><span>@</span><input id="bz-instagram" value={f.instagram} onChange={set("instagram")} autoCapitalize="none" /></div>
            </Field>
            <Field label="Apa yang dijual?" id="bz-produk" error={err.produk} hint="Sebutkan produk utama dan kisaran harganya. Kalau memasak di tempat, tulis alat yang dibawa.">
              <textarea {...p("produk")} rows="4" maxLength="1000" value={f.produk} onChange={set("produk")} />
            </Field>

            <label className={"check" + (err.setuju ? " has-err" : "")}>
              <input type="checkbox" id="bz-setuju" checked={f.setuju} onChange={set("setuju")} />
              <span>Saya menyetujui <Link to="/syarat" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/privasi" target="_blank">Kebijakan Privasi</Link>, serta bersedia mengikuti aturan kebersihan dan jam buka bazar.</span>
            </label>
            {err.setuju && <p className="field-err" role="alert">{err.setuju}</p>}
            {err.form && <p className="form-err" role="alert"><Icon name="info" size={18} />{err.form}</p>}

            <div className="bazar-submit">
              <div className="total"><span>Biaya stand</span><b>{rp(biaya)}</b></div>
              <button className="btn lg" disabled={busy}>{busy ? "Mengirim…" : "Kirim pendaftaran bazar"}</button>
            </div>
          </form>
        )}

        <aside className="bazar-side" aria-label="Ringkasan dan alur pendaftaran">
          {!done && (
            <div className="bill">
              <h2>Satu paket stand</h2>
              <dl>
                <div><dt>{paket.nama}<small>{paket.ukuran}</small></dt><dd>{rp(paket.harga)}</dd></div>
              </dl>
              <ul>{paket.isi.slice(1).map((x) => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
              <p>Untuk seluruh hari bazar. Belum dibayar sekarang.</p>
            </div>
          )}
          <ol className="flow">
            <li><b>Kirim formulir</b>Kamu langsung mendapat kode pendaftaran.</li>
            <li><b>Panitia memeriksa</b>Paling lambat 3 hari kerja, lewat WhatsApp.</li>
            <li><b>Bayar dan ambil nomor stand</b>Setelah slot dikonfirmasi.</li>
          </ol>
          <p className="muted small">Ada pertanyaan? {wa ? <a href={wa} target="_blank" rel="noopener noreferrer">Chat panitia di WhatsApp</a> : <Link to="/bantuan#dukungan">Hubungi panitia lewat Pusat Bantuan</Link>}.</p>
        </aside>
      </div>
    </>
  );
}
