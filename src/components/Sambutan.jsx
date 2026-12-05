import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { RafflesiaMark } from "./Rafflesia.jsx";
import { usePref, useTheme } from "../lib/core.jsx";
import { waLink } from "../data/kontak.js";
import { Link } from "../lib/core.jsx";

const UI = [
  ["interaktif", "Interaktif", "Judul yang bergerak, rafflesia yang bisa diputar, dan animasi."],
  ["sederhana", "Sederhana", "Tanpa animasi. Lebih ringan untuk ponsel lama dan kuota terbatas."],
];
const TEMA = [["light", "Terang"], ["system", "Ikuti perangkat"], ["dark", "Gelap"]];

/* Satu pertanyaan sebelum situs dibuka (halaman di belakangnya diburamkan).
   Dialog yang sama dipakai lagi sebagai Pengaturan, ditambah pilihan tema. */
export default function Sambutan() {
  const { pref, simpan, tutup, pengaturanTerbuka } = usePref();
  const [tema, setTema] = useTheme();
  const pertama = !pref;
  const tampil = pertama || pengaturanTerbuka;
  const [ui, setUi] = useState(pref?.ui || "interaktif");
  const kotak = useRef(null);

  useEffect(() => { if (tampil) setUi(pref?.ui || "interaktif"); }, [tampil]); // eslint-disable-line
  useEffect(() => {
    document.body.classList.toggle("gated", tampil);
    if (!tampil) return;
    kotak.current?.querySelector("input")?.focus();
    const k = (e) => {
      if (e.key === "Escape" && !pertama) tutup();
      if (e.key !== "Tab") return;
      const f = kotak.current.querySelectorAll("input, button, a[href]");
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); document.body.classList.remove("gated"); };
  }, [tampil, pertama, tutup]);

  if (!tampil) return null;
  const kirim = (e) => {
    e.preventDefault();
    simpan({ ui });
  };

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-t">
      <form className="gate-box" ref={kotak} onSubmit={kirim}>
        {!pertama && <button type="button" className="icon-btn gate-x" onClick={tutup} aria-label="Tutup pengaturan"><Icon name="x" size={22} /></button>}
        <RafflesiaMark size={52} />
        <h2 id="gate-t">{pertama ? "Pilih tampilan website" : "Pengaturan"}</h2>
        {pertama && (
          <p className="gate-note">
            <Icon name="info" size={18} />
            <span>Pertanyaan ini hanya muncul sekali di perangkat ini. Tampilan bisa diubah kapan saja lewat <b>Pengaturan</b> <Icon name="gear" size={16} className="gate-ic" /> di bagian atas halaman.</span>
          </p>
        )}

        <fieldset className="choice">
          <legend className={pertama ? "sr" : undefined}>Tampilan</legend>
          <div className="choice-col">
            {UI.map(([v, t, d]) => (
              <label key={v} className={ui === v ? "on" : ""}>
                <input type="radio" name="ui" value={v} checked={ui === v} onChange={() => setUi(v)} />
                <span><b>{t}</b><small>{d}</small></span>
              </label>
            ))}
          </div>
        </fieldset>

        {!pertama && (
          <fieldset className="choice">
            <legend>Tema warna</legend>
            <div className="choice-row">
              {TEMA.map(([v, t]) => (
                <label key={v} className={tema === v ? "on" : ""}>
                  <input type="radio" name="tema" value={v} checked={tema === v} onChange={() => setTema(v)} />{t}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <button className="btn lg block">{pertama ? "Buka website" : "Simpan pengaturan"}</button>
        {!pertama && <p className="muted small">Pengaturan tersimpan di perangkat ini dan berlaku di semua tab.</p>}
      </form>
    </div>
  );
}

/* Tombol WhatsApp mengambang di kanan bawah */
export function TombolWa() {
  const wa = waLink("Halo panitia Student Fest 2027, saya mau bertanya.");
  const isi = (
    <>
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" fill="currentColor">
        <path d="M16 3.2A12.7 12.7 0 0 0 5.1 22.4L3.4 28.7l6.5-1.7A12.7 12.7 0 1 0 16 3.2Zm0 2.3a10.4 10.4 0 1 1-5.3 19.4l-.4-.2-3.7 1 1-3.6-.3-.4A10.4 10.4 0 0 1 16 5.5Zm-4.4 5c-.3 0-.7.1-1 .5-.4.4-1.300 1.300-1.300 3.100s1.300 3.600 1.500 3.800c.2.300 2.600 4.100 6.400 5.600 3.200 1.200 3.800 1 4.500.9.700-.1 2.200-.9 2.500-1.800.3-.9.3-1.600.2-1.800-.1-.2-.3-.300-.7-.5l-2.500-1.200c-.3-.1-.6-.2-.8.2l-1.200 1.400c-.2.2-.4.300-.800.100-.4-.2-1.600-.6-3-1.900-1.100-1-1.900-2.200-2.100-2.600-.2-.4 0-.6.200-.8l.6-.7c.2-.2.2-.4.4-.6.100-.300 0-.5 0-.7l-1.200-2.800c-.3-.7-.6-.6-.800-.6h-.9Z" />
      </svg>
      <span>Chat panitia</span>
    </>
  );
  return wa
    ? <a className="wa-fab" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Chat panitia lewat WhatsApp">{isi}</a>
    : <Link className="wa-fab" to="/bantuan#dukungan" aria-label="Hubungi panitia (nomor WhatsApp belum diisi di kontak.js)">{isi}</Link>;
}
