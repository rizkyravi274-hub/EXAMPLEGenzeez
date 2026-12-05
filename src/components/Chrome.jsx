import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";
import { RafflesiaMark, TabutHias } from "./Rafflesia.jsx";
import { Link, useAuth, useCheckout, usePref } from "../lib/core.jsx";
import { PENYELENGGARA as P, waLink } from "../data/kontak.js";

const NAV = [["Lomba", "/#lomba"], ["Jadwal", "/#jadwal"], ["Artis", "/artis"], ["Tiket", "/#tiket"], ["Bazar", "/bazar"], ["Lokasi", "/#lokasi"], ["Bantuan", "/bantuan"]];

export function Header({ path }) {
  const { user } = useAuth();
  const buy = useCheckout();
  const { bukaPengaturan } = usePref();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const f = () => setSolid(window.scrollY > 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.classList.toggle("nav-open", open);
    const k = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  return (
    <header className={"site-top" + (solid || path !== "/" ? " solid" : "")}>
      <a href="#isi" className="skip">Langsung ke konten</a>
      <Link to="/" className="brand" aria-label="GenzeezCreativeID, beranda">
        <RafflesiaMark size={36} />
        <span>Student Fest<small>by GenzeezCreativeID</small></span>
      </Link>
      <nav id="nav-utama" className={"nav" + (open ? " open" : "")} aria-label="Navigasi utama">
        {NAV.map(([t, h]) => (
          <Link key={h} to={h} aria-current={h === path ? "page" : undefined}>{t}</Link>
        ))}
        <div className="nav-mobile-extra">
          <button type="button" className="btn ghost sm" onClick={() => { setOpen(false); bukaPengaturan(); }}><Icon name="gear" size={18} />Pengaturan tampilan</button>
        </div>
      </nav>
      <div className="top-actions">
        <button type="button" className="set-btn" onClick={bukaPengaturan} aria-label="Pengaturan tampilan dan tema"><Icon name="gear" size={19} /><span>Pengaturan</span></button>
        {user ? (
          <Link to="/akun" className="btn ghost sm acct" aria-label={"Akun " + user.nama.split(" ")[0]} aria-current={path === "/akun" ? "page" : undefined}>
            <Icon name="user" size={18} /><span>{user.nama.split(" ")[0]}</span>
          </Link>
        ) : user === null ? (
          <Link to="/masuk" className="btn ghost sm acct" aria-label="Masuk"><Icon name="user" size={18} /><span>Masuk</span></Link>
        ) : null}
        <button className="btn sm buy-top" onClick={() => buy()}>Beli tiket</button>
        <button className="burger" aria-expanded={open} aria-controls="nav-utama" aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)}>
          <Icon name={open ? "x" : "menu"} size={24} />
        </button>
      </div>
    </header>
  );
}

export function Footer() {
  const wa = waLink();
  return (
    <footer className="foot">
      <div className="foot-in">
        <div className="foot-brand">
          <RafflesiaMark size={56} />
          <p className="foot-title">Student Fest &amp; Bengkulu Culture 2027</p>
          <p>Peringatan Hari Pendidikan Nasional, 23 April sampai 2 Mei 2027, di Stadion Semarak, Kota Bengkulu.</p>
        </div>
        <div>
          <h2>Acara</h2>
          <ul>
            <li><Link to="/#lomba">Lomba</Link></li>
            <li><Link to="/#jadwal">Jadwal</Link></li>
            <li><Link to="/#tiket">Tiket</Link></li>
            <li><Link to="/artis">Bintang tamu</Link></li>
            <li><Link to="/bazar">Daftar bazar</Link></li>
            <li><Link to="/#sponsor">Jadi sponsor</Link></li>
          </ul>
        </div>
        <div>
          <h2>Bantuan</h2>
          <ul>
            <li><Link to="/bantuan">Pusat bantuan</Link></li>
            <li><Link to="/bantuan#aduan">Ajukan aduan</Link></li>
            <li><Link to="/bantuan#dukungan">Dukungan</Link></li>
            <li><Link to="/bantuan#lacak">Lacak tiket bantuan</Link></li>
          </ul>
        </div>
        <div>
          <h2>Legal</h2>
          <ul>
            <li><Link to="/syarat">Syarat &amp; Ketentuan</Link></li>
            <li><Link to="/privasi">Kebijakan Privasi</Link></li>
            <li><Link to="/refund">Kebijakan Refund</Link></li>
          </ul>
        </div>
        <div>
          <h2>Kontak</h2>
          <ul className="foot-contact">
            <li><Icon name="mail" size={16} /> {P.email}</li>
            <li><Icon name="wa" size={16} /> {wa ? <a href={wa} target="_blank" rel="noopener noreferrer">{P.waTampil}</a> : P.waTampil}</li>
            <li><Icon name="pin" size={16} /> {P.alamat}</li>
          </ul>
          <div className="socials">
            <a href={P.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Icon name="ig" /></a>
            <a href={P.tiktok} target="_blank" rel="noopener noreferrer" aria-label="TikTok"><Icon name="tiktok" /></a>
            {P.youtube && <a href={P.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube"><Icon name="yt" /></a>}
          </div>
        </div>
      </div>
      <div className="foot-tabut" aria-hidden="true">{[86, 124, 170, 124, 86].map((h, i) => <TabutHias key={i} size={h} fase={-i * 0.55} />)}</div>
      <p className="foot-word" aria-hidden="true">Sampai jumpa di Semarak</p>
      <div className="foot-legal">
        <p>© 2027 {P.badan} ({P.merek}). Pembayaran diproses oleh Midtrans.</p>
        <p>Rafflesia arnoldii adalah flora yang dilindungi. Lihat di habitatnya, jangan dipetik.</p>
      </div>
    </footer>
  );
}

// Pemberitahuan cookie: hanya cookie penting, jadi cukup informasi + tutup
export function CookieNote() {
  const [show, setShow] = useState(() => { try { return !localStorage.getItem("gz-cookie-ok"); } catch { return false; } });
  if (!show) return null;
  return (
    <div className="cookie" role="region" aria-label="Pemberitahuan cookie">
      <p>Kami hanya memakai cookie penting agar Anda tetap masuk, tanpa pelacak iklan. <Link to="/privasi">Kebijakan Privasi</Link></p>
      <button className="btn sm" onClick={() => { try { localStorage.setItem("gz-cookie-ok", "1"); } catch { /* */ } setShow(false); }}>Mengerti</button>
    </div>
  );
}
