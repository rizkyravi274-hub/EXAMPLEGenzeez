import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { api, Link, useAuth } from "../lib/core.jsx";

export function Field({ label, error, hint, children, id }) {
  return (
    <div className={"field" + (error ? " has-err" : "")}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="field-err" id={id + "-err"} role="alert">{error}</p> : hint ? <p className="field-hint" id={id + "-hint"}>{hint}</p> : null}
    </div>
  );
}

/* Langkah verifikasi email: kode 6 angka yang dikirim ke email pengguna */
export function Verifikasi({ email, kodeDemo, password, onDone, onBack }) {
  const { setUser } = useAuth();
  const [kode, setKode] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(kodeDemo);
  const [tunggu, setTunggu] = useState(60);
  useEffect(() => {
    if (tunggu <= 0) return;
    const t = setTimeout(() => setTunggu(tunggu - 1), 1000);
    return () => clearTimeout(t);
  }, [tunggu]);

  const kirim = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(kode)) return setErr("Masukkan 6 angka dari email.");
    setBusy(true); setErr("");
    try {
      const d = await api("/auth/verifikasi", { method: "POST", body: { email, kode, password } });
      setUser(d.user);
      onDone?.(d.user);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const ulang = async () => {
    setErr(""); setInfo("");
    try {
      const d = await api("/auth/kirim-ulang", { method: "POST", body: { email } });
      if (d.kodeDemo) setDemo(d.kodeDemo);
      setInfo("Kode baru sudah dikirim."); setTunggu(60);
    } catch (ex) { setErr(ex.message); }
  };

  return (
    <form className="auth verif" onSubmit={kirim} noValidate>
      <div className="verif-head">
        <span className="verif-ic"><Icon name="mail" size={26} /></span>
        <div>
          <h3>Cek email kamu</h3>
          <p className="muted">Kami mengirim kode 6 angka ke <b>{email}</b>. Masukkan kodenya, atau tekan tombol di email itu. Periksa juga folder Spam.</p>
        </div>
      </div>
      {demo && <p className="demo-flag"><Icon name="info" size={18} /><span>Mode pengembangan (SMTP belum diisi): kodenya <b>{demo}</b>. Di situs sungguhan kode hanya dikirim ke email.</span></p>}
      <Field label="Kode verifikasi" error={err} id="v-kode">
        <input id="v-kode" className="kode-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, "").slice(0, 6))} autoFocus />
      </Field>
      {info && <p className="bonus-ok" role="status"><Icon name="check" size={18} />{info}</p>}
      <button className="btn block" disabled={busy}>{busy ? "Memeriksa…" : "Verifikasi dan masuk"}</button>
      <p className="auth-switch">
        {tunggu > 0 ? `Kirim ulang kode dalam ${tunggu} detik` : <button type="button" className="linkish" onClick={ulang}>Kirim ulang kode</button>}
        {onBack && <> atau <button type="button" className="linkish" onClick={onBack}>Ganti email</button></>}
      </p>
    </form>
  );
}

export default function AuthForm({ initial = "masuk", onDone, compact = false }) {
  const { setUser } = useAuth();
  const [mode, setMode] = useState(initial);
  const [f, setF] = useState({ nama: "", email: "", hp: "", password: "", id: "", usia: "", izinWali: false, setuju: false });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [lihat, setLihat] = useState(false);
  const [verif, setVerif] = useState(null); // { email, kodeDemo } saat menunggu verifikasi email
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const daftar = mode === "daftar";

  const submit = async (e) => {
    e.preventDefault();
    const v = {};
    if (daftar) {
      if (f.nama.trim().length < 2) v.nama = "Isi nama lengkap.";
      if (!/^\S+@\S+\.\S{2,}$/.test(f.email)) v.email = "Format email belum benar.";
      if (f.hp.replace(/\D/g, "").length < 9) v.hp = "Nomor HP wajib diisi, contoh 0812 3456 7890.";
      if (f.password.length < 8) v.password = "Minimal 8 karakter.";
      if (!f.usia) v.usia = "Pilih kelompok usia.";
      if (f.usia === "anak" && !f.izinWali) v.izinWali = "Perlu izin orang tua/wali.";
      if (!f.setuju) v.setuju = "Centang untuk melanjutkan.";
    } else {
      if (!f.id.trim()) v.id = "Isi email atau nomor HP.";
      if (!f.password) v.password = "Isi kata sandi.";
    }
    setErr(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const d = daftar
        ? await api("/auth/daftar", { method: "POST", body: { nama: f.nama, email: f.email, hp: f.hp, password: f.password, usia: f.usia, izinWali: f.izinWali, setuju: f.setuju } })
        : await api("/auth/masuk", { method: "POST", body: { id: f.id, password: f.password } });
      if (d.perluVerifikasi) { setVerif({ email: d.email, kodeDemo: d.kodeDemo }); return; }
      setUser(d.user);
      onDone?.(d.user);
    } catch (ex) {
      if (ex.perluVerifikasi) { setVerif({ email: ex.email, kodeDemo: ex.kodeDemo }); return; }
      setErr({ [ex.field || "form"]: ex.message });
    } finally {
      setBusy(false);
    }
  };

  if (verif) return <Verifikasi email={verif.email} kodeDemo={verif.kodeDemo} password={f.password} onDone={onDone} onBack={() => { setVerif(null); setMode("daftar"); }} />;

  const p = (k) => ({ id: "a-" + k, "aria-invalid": !!err[k], "aria-describedby": err[k] ? `a-${k}-err` : undefined });

  return (
    <form className={"auth" + (compact ? " compact" : "")} onSubmit={submit} noValidate>
      <div className="seg" role="tablist" aria-label="Masuk atau daftar">
        <button type="button" role="tab" aria-selected={!daftar} onClick={() => { setMode("masuk"); setErr({}); }}>Masuk</button>
        <button type="button" role="tab" aria-selected={daftar} onClick={() => { setMode("daftar"); setErr({}); }}>Daftar akun baru</button>
      </div>

      {daftar ? (
        <>
          <Field label="Nama lengkap" error={err.nama} id="a-nama"><input {...p("nama")} autoComplete="name" value={f.nama} onChange={set("nama")} /></Field>
          <Field label="Email" error={err.email} hint="Kode verifikasi akan dikirim ke email ini." id="a-email"><input {...p("email")} type="email" autoComplete="email" value={f.email} onChange={set("email")} /></Field>
          <Field label="Nomor HP / WhatsApp (wajib)" error={err.hp} hint="Untuk info pesanan & technical meeting. Tidak kami bagikan." id="a-hp">
            <div className="input-prefix"><span>+62</span><input {...p("hp")} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="812 3456 7890" value={f.hp} onChange={set("hp")} required /></div>
          </Field>
        </>
      ) : (
        <Field label="Email atau nomor HP" error={err.id} id="a-id"><input {...p("id")} autoComplete="username" value={f.id} onChange={set("id")} /></Field>
      )}

      <Field label="Kata sandi" error={err.password} hint={daftar ? "Minimal 8 karakter." : undefined} id="a-password">
        <div className="input-suffix">
          <input {...p("password")} type={lihat ? "text" : "password"} autoComplete={daftar ? "new-password" : "current-password"} value={f.password} onChange={set("password")} />
          <button type="button" onClick={() => setLihat(!lihat)} aria-label={lihat ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}><Icon name={lihat ? "eyeOff" : "eye"} size={18} /></button>
        </div>
      </Field>

      {daftar && (
        <>
          <fieldset className={"radio-row" + (err.usia ? " has-err" : "")}>
            <legend>Usia</legend>
            <label><input type="radio" name="usia" value="dewasa" checked={f.usia === "dewasa"} onChange={set("usia")} /> 18 tahun ke atas</label>
            <label><input type="radio" name="usia" value="anak" checked={f.usia === "anak"} onChange={set("usia")} /> Di bawah 18 tahun</label>
            {err.usia && <p className="field-err" role="alert">{err.usia}</p>}
          </fieldset>
          {f.usia === "anak" && (
            <label className={"check" + (err.izinWali ? " has-err" : "")}>
              <input type="checkbox" checked={f.izinWali} onChange={set("izinWali")} />
              <span>Orang tua/wali saya sudah mengetahui dan menyetujui pendaftaran ini serta pemrosesan data saya.</span>
            </label>
          )}
          <label className={"check" + (err.setuju ? " has-err" : "")}>
            <input type="checkbox" checked={f.setuju} onChange={set("setuju")} />
            <span>Saya menyetujui <Link to="/syarat" target="_blank">Syarat &amp; Ketentuan</Link> dan <Link to="/privasi" target="_blank">Kebijakan Privasi</Link>.</span>
          </label>
          {(err.izinWali || err.setuju) && <p className="field-err" role="alert">{err.izinWali || err.setuju}</p>}
        </>
      )}

      {err.form && <p className="form-err" role="alert"><Icon name="info" size={18} />{err.form}</p>}
      <button className="btn block" disabled={busy}>{busy ? "Memproses…" : daftar ? "Buat akun" : "Masuk"}</button>
      <p className="auth-switch">
        {daftar ? "Sudah punya akun? " : "Belum punya akun? "}
        <button type="button" className="linkish" onClick={() => { setMode(daftar ? "masuk" : "daftar"); setErr({}); }}>{daftar ? "Masuk" : "Daftar sekarang"}</button>
      </p>
    </form>
  );
}
