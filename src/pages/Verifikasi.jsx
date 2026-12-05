import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { api, Link, navigate, useAuth } from "../lib/core.jsx";

/* Dibuka dari tombol "Verifikasi email" di email. Pengguna memasukkan kata sandi yang dipakai saat
   mendaftar; server memeriksa token di tautan DAN kata sandinya sebelum akun diaktifkan.
   Pemeriksaan sandi mencegah orang lain mendaftar dengan email kamu lalu ikut memakai tautan ini. */
export default function HalamanVerifikasi() {
  const { setUser } = useAuth();
  const t = new URLSearchParams(window.location.search).get("t");
  const [status, setStatus] = useState(t ? "isi" : "gagal");
  const [err, setErr] = useState(t ? "" : "Tautan verifikasi tidak lengkap.");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const kirim = async (e) => {
    e.preventDefault();
    if (!pw) return setErr("Isi kata sandi yang kamu buat saat mendaftar.");
    setBusy(true); setErr("");
    try {
      const d = await api("/auth/verifikasi", { method: "POST", body: { token: t, password: pw } });
      setUser(d.user); setStatus("ok");
      setTimeout(() => navigate("/akun", { replace: true }), 1500);
    } catch (ex) {
      setErr(ex.message);
      if (ex.field !== "password") setStatus("gagal");
    } finally { setBusy(false); }
  };
  return (
    <div className="sec sim">
      <div className="form-card result" aria-live="polite">
        {status === "isi" && (
          <form className="auth" onSubmit={kirim} noValidate>
            <h2>Satu langkah lagi</h2>
            <p className="muted">Masukkan kata sandi yang kamu buat saat mendaftar untuk mengaktifkan akun.</p>
            <div className={"field" + (err ? " has-err" : "")}>
              <label htmlFor="vf-pw">Kata sandi</label>
              <input id="vf-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!err} aria-describedby={err ? "vf-err" : undefined} autoFocus />
              {err && <p className="field-err" id="vf-err" role="alert">{err}</p>}
            </div>
            <button className="btn block" disabled={busy}>{busy ? "Memeriksa…" : "Verifikasi dan masuk"}</button>
          </form>
        )}
        {status === "ok" && <><div className="ok-badge"><Icon name="check" size={28} /></div><h2>Email terverifikasi</h2><p className="muted">Kamu sudah masuk. Membuka halaman Akun…</p></>}
        {status === "gagal" && <><div className="ok-badge wait"><Icon name="info" size={26} /></div><h2>Verifikasi gagal</h2><p className="muted">{err}</p><Link to="/masuk" className="btn">Masuk untuk minta kode baru</Link></>}
      </div>
    </div>
  );
}
