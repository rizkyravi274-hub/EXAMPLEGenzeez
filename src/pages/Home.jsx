import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import { Bloom, Glyph, Stadion, TabutHias } from "../components/Rafflesia.jsx";
import { api, Link, navigate, reduceMotion, useCheckout, useCountdown, usePref } from "../lib/core.jsx";
import { ARTIS } from "../data/artis.js";
import { KartuArtis } from "./Artis.jsx";
import { LOMBA, KONSER, TIKET, RUNDOWN, BAZAR, PUNCAK, FUNRUN, FUNRUN_MULAI, LOMBA_DIBUKA, LOMBA_TAMPIL, PARTYRUN_BONUS, RUNDOWN_DIBUKA, HARI_PERTAMA, JUMLAH_HARI, VENUE, VENUE_MAPS, VENUE_LINK, rp } from "../data/katalog.js";
import { SPONSOR_TIERS, PAKET_SPONSOR } from "../data/sponsors.js";
import { FAQ } from "../data/konten.js";

const byId = Object.fromEntries([...LOMBA, KONSER].map((x) => [x.id, x]));

function Countdown({ target, label }) {
  const v = useCountdown(target);
  const n = ["hari", "jam", "menit", "detik"];
  return (
    <div className="cd" role="timer" aria-label={`${label}: ${v[0]} hari ${v[1]} jam ${v[2]} menit`}>
      {v.map((x, i) => (
        <div key={i} className="cd-cell" aria-hidden="true">
          <b>{String(x).padStart(2, "0")}</b><span>{n[i]}</span>
        </div>
      ))}
    </div>
  );
}

function useMedia(q) {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [q]);
  return m;
}

/* ---------------- Hero: judul yang hidup ----------------
   Tiap huruf memakai sumbu ketebalan font (100–900). Tanpa kursor, gelombang tebal-tipis
   berjalan di sepanjang judul. Saat kursor atau jari mendekat, huruf di sekitarnya menebal
   dan sedikit terangkat. Ketuk di mana saja untuk mengirim riak dari titik itu. */
const BARIS = ["Student Fest", "& Bengkulu", "Culture 2027"];

function JudulHidup({ diam }) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || diam || reduceMotion()) {
      root?.querySelectorAll(".kt").forEach((e) => { e.style.fontVariationSettings = ""; e.style.translate = ""; });
      return;
    }
    const els = [...root.querySelectorAll(".kt")];
    const w = els.map(() => 900);
    let ptr = null, riak = null, raf = 0, terlihat = true;

    const frame = (t) => {
      raf = requestAnimationFrame(frame);
      if (!terlihat) return;
      const kotak = els.map((e) => e.getBoundingClientRect());
      const lebar = root.getBoundingClientRect();
      els.forEach((e, i) => {
        const cx = kotak[i].left + kotak[i].width / 2, cy = kotak[i].top + kotak[i].height / 2;
        let target, angkat = 0;
        if (ptr) {
          const d = Math.hypot(cx - ptr.x, cy - ptr.y);
          const dekat = Math.exp(-((d / (lebar.width * 0.2 + 90)) ** 2));
          target = 240 + 660 * dekat;
          angkat = dekat * -0.045;
        } else {
          // gelombang diam: berjalan dari kiri ke kanan, tiap baris sedikit tertinggal
          const fase = t * 0.0011 - ((cx - lebar.left) / lebar.width) * 4.2 - (cy - lebar.top) * 0.004;
          target = 590 + 310 * Math.sin(fase);
        }
        if (riak) {
          const umur = (t - riak.t) / 1000, d = Math.hypot(cx - riak.x, cy - riak.y);
          const cincin = Math.exp(-(((d - umur * 900) / 110) ** 2)) * Math.max(0, 1 - umur / 1.6);
          target = target + (900 - target) * cincin;
          angkat -= cincin * 0.09;
          if (umur > 1.6) riak = null;
        }
        w[i] += (target - w[i]) * 0.16;
        e.style.fontVariationSettings = `"wght" ${w[i].toFixed(0)}`;
        e.style.translate = `0 ${angkat.toFixed(3)}em`;
      });
    };
    const gerak = (e) => { ptr = { x: e.clientX, y: e.clientY }; };
    const pergi = () => { ptr = null; };
    const ketuk = (e) => { riak = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const hero = root.closest(".hero");
    hero.addEventListener("pointermove", gerak);
    hero.addEventListener("pointerleave", pergi);
    hero.addEventListener("pointercancel", pergi);
    hero.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && pergi());
    hero.addEventListener("pointerdown", ketuk);
    const io = new IntersectionObserver(([x]) => { terlihat = x.isIntersecting; });
    io.observe(root);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf); io.disconnect();
      hero.removeEventListener("pointermove", gerak); hero.removeEventListener("pointerleave", pergi);
      hero.removeEventListener("pointercancel", pergi); hero.removeEventListener("pointerdown", ketuk);
    };
  }, [diam]);
  return (
    <h1 id="hero-title" ref={ref} aria-label="Student Fest & Bengkulu Culture 2027">
      {BARIS.map((b, k) => (
        <span key={b} className={"h-l" + (k + 1)} aria-hidden="true">
          {[...b].map((c, i) => (c === " " ? <span key={i} className="kt-sp"> </span> : <span key={i} className="kt">{c}</span>))}
        </span>
      ))}
    </h1>
  );
}

/* Panel tiket EduRun: acara puncak, ditaruh di bagian paling atas beranda.
   Sisa kuota sertifikat + medali diambil langsung dari server dan diperbarui tiap 15 detik. */
function FunRunPanel() {
  const buy = useCheckout();
  const [k, setK] = useState(null);
  useEffect(() => {
    const ambil = () => api("/partyrun").then(setK).catch(() => {});
    ambil();
    const t = setInterval(() => { if (!document.hidden) ambil(); }, 15000);
    return () => clearInterval(t);
  }, []);
  const sisa = k ? k.sisaBonus : PARTYRUN_BONUS;
  return (
    <aside className="fr-panel" aria-labelledby="fr-t">
      <p className="fr-tag"><Glyph name="funrun" size={22} />Acara puncak</p>
      <h2 id="fr-t">{FUNRUN.nama}</h2>
      <p className="fr-when">Minggu, 2 Mei 2027, {FUNRUN.jam}<span>Start dan finish di Stadion Semarak</span></p>
      <Countdown target={FUNRUN_MULAI} label="Menuju start EduRun" />
      <ul className="fr-isi">
        <li><Icon name="check" size={16} />{PARTYRUN_BONUS} peserta pertama dapat sertifikat dan medali</li>
        <li><Icon name="check" size={16} />Setiap peserta dapat 1 soft drink dan 1 apel</li>
      </ul>
      <div className="fr-sisa" aria-live="polite">
        <span>{sisa > 0 ? <>Sisa <b>{sisa}</b> dari {PARTYRUN_BONUS} kuota sertifikat dan medali</> : "Kuota sertifikat dan medali sudah habis"}</span>
        <span className="fr-bar" aria-hidden="true"><i style={{ width: (100 * (PARTYRUN_BONUS - sisa)) / PARTYRUN_BONUS + "%" }} /></span>
      </div>
      <div className="fr-buy">
        <p><b>{rp(FUNRUN.harga)}</b>per {FUNRUN.satuan}</p>
        <button className="btn lg" onClick={() => buy("funrun")}>Beli tiket EduRun</button>
      </div>
    </aside>
  );
}

function Hero({ simple }) {
  const buy = useCheckout();
  return (
    <section className={"hero" + (simple ? " hero-simple" : "")} aria-labelledby="hero-title">
      <div className="hero-in">
        <div className="hero-tabut" aria-hidden="true"><TabutHias size={300} fase={-0.9} className="jauh" /><TabutHias size={440} /><TabutHias size={220} fase={-1.7} className="jauh" /></div>
        <p className="hero-kicker">Hari Pendidikan Nasional, 23 April sampai 2 Mei 2027, Stadion Semarak</p>
        <JudulHidup diam={simple} />
        <div className="hero-foot">
          <div className="hero-copy">
            <p className="hero-lead">Sepuluh hari milik pelajar Bengkulu, ditutup dengan EduRun di pagi 2 Mei dan konser di malamnya.</p>
            <div className="hero-cta">
              <button className="btn lg" onClick={() => buy("funrun")}><Icon name="ticket" size={20} />Beli tiket EduRun</button>
              <button className="btn ghost lg" onClick={() => buy("reguler")}>Tiket konser</button>
            </div>
          </div>
          <FunRunPanel />
        </div>
        {!simple && <p className="hero-hint" aria-hidden="true"><Icon name="hand" size={18} />Gerakkan kursor atau jari di atas judul, lalu ketuk.</p>}
      </div>

      {!simple && <div className="ticker" aria-hidden="true">
        <div className="ticker-run">
          {[0, 1].map((k) => (
            <span key={k}>
              {LOMBA.map((l) => <i key={l.id}>{l.nama}<TabutHias size={30} /></i>)}
              <i>Bazar<TabutHias size={30} /></i><i>Konser puncak<TabutHias size={30} /></i>
            </span>
          ))}
        </div>
      </div>}
    </section>
  );
}

/* ---------------- Lomba, tampilan sederhana: daftar kartu tanpa bunga ---------------- */
function LombaSederhana() {
  const buy = useCheckout();
  return (
    <section id="lomba" className={"band" + (LOMBA_TAMPIL ? "" : " lomba-tutup")} aria-labelledby="lomba-t">
      {!LOMBA_TAMPIL && <SegeraHadir />}
      <div className="sec lomba-isi" inert={LOMBA_TAMPIL ? undefined : ""} aria-hidden={LOMBA_TAMPIL ? undefined : true}>
        <div className="sec-head">
          <h2 id="lomba-t">Enam lomba</h2>
          <p className="lead">Jadwal, biaya, hadiah, dan syarat tiap lomba. Pendaftaran dibayar online dan langsung tercatat di akunmu.</p>
        </div>
        <div className="lomba-list">
          {LOMBA.map((l) => (
            <article key={l.id} className={"lomba-card c-" + l.warna}>
              <header>
                <span className="lomba-ic"><Glyph name={l.id} size={30} /></span>
                <div><h3>{l.nama}</h3><p className="lomba-sub">{l.sub}</p></div>
              </header>
              <dl className="facts">
                <div><dt>Waktu</dt><dd>{l.tgl}<small>{l.jam}</small></dd></div>
                <div><dt>Biaya</dt><dd>{rp(l.harga)}<small>per {l.satuan}</small></dd></div>
                <div className="wide"><dt>Lokasi</dt><dd>{l.tempat}</dd></div>
                <div className="wide"><dt>Hadiah</dt><dd>{l.hadiah}</dd></div>
              </dl>
              <ul className="rules">{l.syarat.map((x) => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul>
              <TombolDaftar l={l} />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* Tombol daftar lomba. EduRun selalu bisa dibeli; lomba lain menunggu LOMBA_DIBUKA. */
function TombolDaftar({ l, lg }) {
  const buy = useCheckout();
  const buka = l.id === "funrun" || LOMBA_DIBUKA;
  if (!buka) return <span className={"btn soon" + (lg ? " lg" : "")} aria-disabled="true">Pendaftaran segera dibuka</span>;
  return <button className={"btn" + (lg ? " lg" : "")} onClick={() => buy(l.id)}>{l.id === "funrun" ? "Beli tiket " + l.nama : "Daftar " + l.nama}</button>;
}

/* Penutup bagian lomba bila LOMBA_TAMPIL = false (katalog.js) */
function SegeraHadir() {
  const buy = useCheckout();
  return (
    <div className="segera" role="region" aria-labelledby="segera-t">
      <div className="segera-box">
        <p className="segera-tag">Lomba</p>
        <h2 id="segera-t">Coming soon</h2>
        <p>Mewarnai, LCC, Taekwondo, Cosplay Competition, dan Beyblade sedang disiapkan. Pendaftaran dibuka segera; pantau Instagram @genzeezcreativeid.</p>
        <div className="row">
          <button className="btn lg" onClick={() => buy("funrun")}><Icon name="ticket" size={20} />Beli tiket EduRun</button>
          <Link to="/#jadwal" className="btn ghost lg">Lihat jadwal</Link>
        </div>
      </div>
    </div>
  );
}

/* Foto lomba sebagai latar samar di belakang rafflesia. Berganti saat lomba yang dipilih
   berubah, dan bergilir pelan di antara foto lomba itu. */
function FotoLatar({ lomba }) {
  const [n, setN] = useState(0);
  const foto = lomba.foto || [];
  useEffect(() => {
    setN(0);
    if (foto.length < 2 || reduceMotion()) return;
    const t = setInterval(() => setN((x) => x + 1), 4500);
    return () => clearInterval(t);
  }, [lomba.id, foto.length]);
  return (
    <div className="stage-photo" aria-hidden="true">
      {LOMBA.flatMap((l) => (l.foto || []).map((src, k) => (
        <img key={src} src={src} alt="" loading="lazy" decoding="async" className={l.id === lomba.id && k === n % foto.length ? "on" : ""} />
      )))}
    </div>
  );
}

/* ---------------- Lomba: rincian di kiri, rafflesia di kanan ----------------
   Di desktop bunga dipotong separuh di tepi kanan layar dan kelopak aktif menghadap ke kiri.
   Di ponsel bunga tampil utuh di atas rincian. Cakram tengah = konser puncak. */
function Lomba({ active, setActive }) {
  const buy = useCheckout();
  const desktop = useMedia("(min-width: 901px)");
  const cur = byId[active] || LOMBA[0];
  const konser = cur.id === "konser";
  return (
    <section id="lomba" className={"stage" + (LOMBA_TAMPIL ? "" : " lomba-tutup")} aria-labelledby="lomba-t">
      <FotoLatar lomba={cur} />
      {!LOMBA_TAMPIL && <SegeraHadir />}
      <div className="sec stage-in" inert={LOMBA_TAMPIL ? undefined : ""} aria-hidden={LOMBA_TAMPIL ? undefined : true}>
        <div className="stage-copy">
          <div className="sec-head on-dark">
            <h2 id="lomba-t">Enam kelopak, enam lomba</h2>
            <p className="lead">Putar rafflesia dengan mengetuk kelopaknya, atau pilih dari daftar. Cakram di tengah untuk konser puncak.</p>
          </div>
          <div className="lomba-tabs" role="group" aria-label="Pilih lomba">
            {LOMBA.map((l) => (
              <button key={l.id} className={"c-" + l.warna + (l.id === cur.id ? " on" : "")} aria-pressed={l.id === cur.id} onClick={() => setActive(l.id)}>
                <i aria-hidden="true" />{l.nama}
              </button>
            ))}
          </div>
          <article className={"lomba-card c-" + cur.warna} key={cur.id} aria-live="polite">
            <header>
              <span className="lomba-ic"><Glyph name={cur.id} size={34} /></span>
              <div>
                <h3>{cur.nama}</h3>
                <p className="lomba-sub">{cur.sub}</p>
              </div>
              {!konser && <p className="lomba-fee"><b>{rp(cur.harga)}</b>per {cur.satuan}</p>}
            </header>
            <dl className="facts">
              <div><dt>Waktu</dt><dd>{cur.tgl}<small>{cur.jam}</small></dd></div>
              <div><dt>Lokasi</dt><dd>{cur.tempat}</dd></div>
              {!konser && <div className="wide"><dt>Hadiah</dt><dd>{cur.hadiah}</dd></div>}
            </dl>
            <ul className="rules">{(konser ? cur.isi : cur.syarat).map((x) => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul>
            <div className="lomba-cta">
              {konser
                ? <button className="btn lg" onClick={() => buy("reguler")}><Icon name="ticket" size={20} />Beli tiket konser</button>
                : <TombolDaftar l={cur} lg />}
              <Link to="/bantuan" className="linkish">Tanya panitia</Link>
            </div>
          </article>
        </div>
        <div className="stage-bloom">
          <Bloom items={LOMBA} active={active} onSelect={setActive} face={desktop ? -90 : 30} />
        </div>
      </div>
    </section>
  );
}

/* ---------------- Jadwal: sepuluh hari yang bisa dipilih ---------------- */
const HARI = Array.from({ length: JUMLAH_HARI }, (_, i) => {
  const d = new Date(HARI_PERTAMA + "T12:00:00+07:00");
  d.setUTCDate(d.getUTCDate() + i);
  const iso = d.toISOString().slice(0, 10);
  const f = (o) => d.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", ...o });
  return {
    iso, tgl: f({ day: "numeric" }), hari: f({ weekday: "short" }), panjang: f({ weekday: "long", day: "numeric", month: "long" }),
    acara: RUNDOWN.filter((r) => r.hari === iso),
    bazar: iso >= BAZAR.mulai && iso <= BAZAR.selesai,
  };
});

function Jadwal({ pilihLomba }) {
  const buy = useCheckout();
  const [i, setI] = useState(0);
  const strip = useRef(null);
  const h = HARI[i];
  const pilih = (n) => {
    const k = Math.max(0, Math.min(HARI.length - 1, n));
    setI(k);
    strip.current?.children[k]?.focus();
  };
  const tombol = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); pilih(i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); pilih(i - 1); }
  };
  return (
    <section id="jadwal" className="band" aria-labelledby="jd-t">
      <div className="sec">
        <div className="sec-head">
          <h2 id="jd-t">Sepuluh hari menuju 2 Mei</h2>
          <p className="lead">{RUNDOWN_DIBUKA ? "Pilih tanggal untuk melihat acaranya. Titik berwarna menandai hari yang ada lombanya." : "Tanggal acara sudah ditetapkan. Rundown tiap hari diumumkan segera."}</p>
        </div>
        <div className="days" style={{ "--n": HARI.length }} role="tablist" aria-label="Tanggal acara" ref={strip} onKeyDown={tombol}>
          {HARI.map((d, k) => (
            <button key={d.iso} role="tab" aria-selected={k === i} aria-controls="day-panel" tabIndex={k === i ? 0 : -1} className={"day" + (RUNDOWN_DIBUKA && d.acara.length ? " has" : "") + (k === i ? " on" : "")} onClick={() => setI(k)}>
              <span className="day-w">{d.hari}</span>
              <b>{d.tgl}</b>
              <span className="day-dots">{RUNDOWN_DIBUKA && d.acara.map((a, n) => <i key={n} className={"c-" + byId[a.id].warna} />)}</span>
              {RUNDOWN_DIBUKA && <span className="sr">{d.acara.length ? d.acara.length + " acara" : "tidak ada acara"}</span>}
            </button>
          ))}
        </div>
        <div className="day-panel" id="day-panel" role="tabpanel" aria-live="polite" key={h.iso}>
          <p className="day-title">{h.panjang}</p>
          {!RUNDOWN_DIBUKA ? (
            <div className="day-soon">
              <b>Coming soon</b>
              <p>Rundown hari ini sedang disusun panitia dan akan diumumkan di sini serta di Instagram @genzeezcreativeid.</p>
              {h.iso === "2027-05-02" && <button className="btn" onClick={() => buy("funrun")}><Icon name="ticket" size={18} />Beli tiket EduRun</button>}
            </div>
          ) : <>
          {h.acara.length === 0 && (
            <p className="day-empty">
              Tidak ada acara panggung di hari ini.
              " Stadion bersiap untuk lomba, EduRun, dan konser 2 Mei."
            </p>
          )}
          <ul className="events">
            {h.acara.map((a) => {
              const l = byId[a.id];
              return (
                <li key={a.judul} className={"event c-" + l.warna}>
                  <time>{a.jam}</time>
                  <div>
                    <h3>{a.judul}</h3>
                    <p>{a.isi}</p>
                  </div>
                  {a.id === "konser"
                    ? <Link to="/#tiket" className="btn sm ghost">Lihat tiket</Link>
                    : a.id === "funrun"
                      ? <button className="btn sm" onClick={() => buy("funrun")}>Beli tiket</button>
                      : <button className="btn sm ghost" onClick={() => pilihLomba(a.id)}>{LOMBA_DIBUKA ? "Lihat lomba" : "Segera hadir"}</button>}
                </li>
              );
            })}
            {h.bazar && (
              <li className="event c-nila event-bazar">
                <time>{BAZAR.jam.slice(0, 5)}</time>
                <div><h3>Bazar buka</h3><p>Kuliner, thrift, dan kriya dari UMKM dan komunitas Bengkulu, sampai pukul 21.00.</p></div>
                <Link to="/bazar" className="btn sm ghost">Buka stand</Link>
              </li>
            )}
          </ul>
          </>}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Konser puncak ---------------- */
function Puncak({ simple }) {
  const buy = useCheckout();
  const sorot = (e) => {
    if (simple || e.pointerType === "touch") return;
    const b = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", e.clientX - b.left + "px");
    e.currentTarget.style.setProperty("--my", e.clientY - b.top + "px");
  };
  return (
    <section id="konser" className="puncak" aria-labelledby="pc-t" onPointerMove={sorot}>
      <div className="sec">
        <div className="puncak-in">
          <div>
            <h2 id="pc-t">Minggu malam, stadion jadi panggung</h2>
            <p className="puncak-tag"><Glyph name="konser" size={28} />{KONSER.tgl}, {KONSER.jam}, Stadion Semarak</p>
            <ul className="puncak-list">{KONSER.isi.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div className="puncak-cd">
            <p>Lampu panggung menyala dalam</p>
            <Countdown target={PUNCAK} label="Menuju konser puncak" />
            <button className="btn lg" onClick={() => buy("reguler")}><Icon name="ticket" size={20} />Beli tiket konser</button>
          </div>
        </div>

        <div className="lineup">
          <div className="sec-row">
            <h3>Bintang tamu</h3>
            <Link to={ARTIS.length === 1 ? "/artis/" + ARTIS[0].slug : "/artis"} className="btn light sm">{ARTIS.length === 1 ? "Lihat profil artis" : "Profil semua artis"}</Link>
          </div>
          {ARTIS.length === 1 ? (
            <div className="artis-solo">
              <div className="artis-grid solo"><KartuArtis a={ARTIS[0]} /></div>
              <div className="artis-solo-isi">
                <h4>Namanya diumumkan menjelang hari H</h4>
                <p>Panitia sedang menuntaskan kontrak. Nama, profil, dan lagu yang dibawakan akan tampil di sini dan di Instagram resmi begitu sudah pasti.</p>
                <ul>
                  <li><Icon name="check" size={18} />Tampil {KONSER.tgl}, {KONSER.jam}</li>
                  <li><Icon name="check" size={18} />Dibuka band pelajar Bengkulu</li>
                  <li><Icon name="check" size={18} />Semua kelas tiket bisa menonton</li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="artis-grid">{ARTIS.map((a) => <KartuArtis key={a.slug} a={a} />)}</div>
          )}
        </div>
      </div>
    </section>
  );
}

function Tiket() {
  const buy = useCheckout();
  return (
    <section id="tiket" className="band" aria-labelledby="tk-t">
      <div className="sec">
        <div className="sec-head">
          <h2 id="tk-t">Tiket konser dan festival</h2>
          <p className="lead">Harga sudah termasuk semua biaya. Bayar dengan QRIS, kartu, Virtual Account, atau e-wallet, lalu QR masuk baru terbit setelah pembayaran lunas.</p>
        </div>
        <div className="tickets">
          {TIKET.map((t) => (
            <article key={t.id} className={"ticket" + (t.top ? " top" : "")}>
              <div className="ticket-main">
                <p className="ticket-tag">{t.tag}</p>
                <h3>{t.nama}</h3>
                <p className="ticket-price">{rp(t.harga)}</p>
                <ul>{t.fitur.map((f) => <li key={f}><Icon name="check" size={16} />{f}</li>)}</ul>
              </div>
              <div className="ticket-stub">
                <span>2 Mei 2027<br />Stadion Semarak</span>
                <button className={"btn" + (t.top ? "" : " dark")} onClick={() => buy(t.id)}>Pilih {t.nama}</button>
              </div>
            </article>
          ))}
        </div>
        <ul className="pay-strip" aria-label="Metode pembayaran">
          {["QRIS", "Visa", "Mastercard", "JCB", "BCA VA", "BNI VA", "BRI VA", "Mandiri", "GoPay", "ShopeePay"].map((m) => <li key={m}>{m}</li>)}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Bazar ---------------- */
function Bazar() {
  const p = BAZAR.paket;
  return (
    <section id="bazar" className="bazar" aria-labelledby="bz-t">
      <div className="sec bazar-in">
        <div className="bazar-copy">
          <h2 id="bz-t">Punya jualan? Buka stand di bazar</h2>
          <p className="lead">Bazar buka {BAZAR.tgl}, setiap hari {BAZAR.jam}, tepat di jalur masuk penonton. Terbuka untuk UMKM, komunitas, dan kelas wirausaha sekolah.</p>
          <Link to="/bazar" className="btn lg">Daftar bazar</Link>
          <p className="bazar-note">Pendaftaran ditutup {BAZAR.batasDaftar}. Biaya dibayar setelah slot dikonfirmasi panitia.</p>
        </div>
        <Link to="/bazar" className="stall" aria-label={"Daftar bazar, " + p.nama + " " + rp(p.harga)}>
          <span className="stall-roof" aria-hidden="true" />
          <span className="stall-body">
            <b>{p.nama}</b>
            <strong>{rp(p.harga)}</strong>
            <small>satu harga untuk seluruh hari bazar</small>
            <ul>{p.isi.map((x) => <li key={x}><Icon name="check" size={16} />{x}</li>)}</ul>
          </span>
        </Link>
      </div>
    </section>
  );
}

function Ajaran() {
  const A = [
    ["Ing Ngarsa Sung Tuladha", "Di depan memberi teladan", "Lewat lomba, pelajar menunjukkan karya dan sportivitas."],
    ["Ing Madya Mangun Karsa", "Di tengah membangun semangat", "Lari, bertanding, dan bazar mempertemukan sekolah se-Bengkulu."],
    ["Tut Wuri Handayani", "Di belakang memberi dorongan", "Guru, panitia, dan sponsor mendukung setiap langkah pelajar."],
  ];
  return (
    <section className="band ajaran" aria-labelledby="aj-t">
      <div className="sec">
        <div className="sec-head">
          <h2 id="aj-t">Kenapa 2 Mei</h2>
          <p className="lead">Tanggal lahir Ki Hajar Dewantara diperingati sebagai Hari Pendidikan Nasional. Tiga ajarannya jadi pegangan festival ini.</p>
        </div>
        <ol className="ajaran-list">
          {A.map(([j, t, d]) => (
            <li key={j}><p className="aj-jawa" lang="jv">{j}</p><p className="aj-arti">{t}</p><p>{d}</p></li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Sponsor() {
  return (
    <section id="sponsor" className="band sponsor-field" aria-labelledby="sp-t">
      <div className="sec">
        <div className="sec-head">
          <h2 id="sp-t">Sponsor dan mitra</h2>
          <p className="lead">Slot sponsor masih terbuka. Logo mitra akan tampil di sini, di panggung, dan di race kit.</p>
        </div>
        {SPONSOR_TIERS.map((tier) => (
          <div key={tier.id} className={"tier tier-" + tier.ukuran}>
            <h3>{tier.nama}</h3>
            <ul>
              {tier.items.map((s, i) => {
                const inner = s.logo ? <img src={s.logo} alt={s.nama} loading="lazy" /> : <span className="slot">Logo {s.nama}</span>;
                return <li key={i}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer sponsored">{inner}</a> : inner}</li>;
              })}
            </ul>
          </div>
        ))}
        <div className="sponsor-cta">
          <div>
            <h3>Mau jadi sponsor?</h3>
            <ul className="paket">{PAKET_SPONSOR.map((p) => <li key={p.nama}><b>{p.nama}</b>{p.isi}</li>)}</ul>
          </div>
          <Link to="/bantuan?jenis=dukungan&kategori=Kerja%20sama%20sponsor#dukungan" className="btn lg">Ajukan kerja sama</Link>
        </div>
      </div>
    </section>
  );
}

function Lokasi() {
  // Peta Google langsung tampil bila pengunjung sudah menekan "Mengerti" di pemberitahuan cookie
  const [peta, setPeta] = useState(() => { try { return !!localStorage.getItem("gz-cookie-ok"); } catch { return false; } });
  const INFO = [
    ["pin", "Alamat", VENUE],
    ["cal", "Gerbang", "Dibuka satu jam sebelum tiap acara dimulai."],
    ["qr", "Masuk", "Tunjukkan QR di ponsel. Satu QR untuk satu pesanan."],
    ["store", "Bazar", "Di jalur masuk penonton, " + BAZAR.jam + "."],
  ];
  return (
    <section id="lokasi" className="band" aria-labelledby="lk-t">
      <div className="sec lokasi">
        <div>
          <p className="lokasi-mark" aria-hidden="true"><Stadion width={280} /></p>
          <h2 id="lk-t">Semua di Stadion Semarak</h2>
          <p className="lead">Lomba, bazar, start EduRun, dan konser puncak diadakan di satu lokasi di pusat Kota Bengkulu.</p>
          <ul className="lokasi-info">
            {INFO.map(([ic, t, d]) => <li key={t}><Icon name={ic} size={20} /><span><b>{t}</b>{d}</span></li>)}
          </ul>
          <a className="btn" href={VENUE_LINK} target="_blank" rel="noopener noreferrer">Petunjuk arah di Google Maps <Icon name="external" size={16} /></a>
        </div>
        <div className="map-box">
          {peta ? (
            <iframe title="Peta Stadion Semarak, Kota Bengkulu" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={VENUE_MAPS} />
          ) : (
            <button className="map-consent" onClick={() => setPeta(true)}>
              <Icon name="pin" size={28} />
              <span>Tampilkan peta</span>
              <small>Peta dimuat dari Google dan bisa memasang cookie Google.</small>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function FaqTeaser() {
  const [o, setO] = useState(0);
  const items = FAQ.slice(0, 5);
  return (
    <section className="band" aria-labelledby="fq-t">
      <div className="sec faq-teaser">
        <div className="faq-side">
          <h2 id="fq-t">Yang sering ditanyakan</h2>
          <p className="lead">Tidak menemukan jawabannya? Pusat Bantuan juga menerima aduan.</p>
          <Link to="/bantuan" className="btn ghost">Buka Pusat Bantuan</Link>
        </div>
        <div className="faq">
          {items.map((f, k) => (
            <div key={f.q} className={"faq-item" + (o === k ? " on" : "")}>
              <h3>
                <button aria-expanded={o === k} aria-controls={"fq-" + k} onClick={() => setO(o === k ? -1 : k)}>
                  {f.q}<Icon name="plus" size={20} className="faq-ic" />
                </button>
              </h3>
              <div id={"fq-" + k} className="faq-a" hidden={o !== k}><p>{f.a}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* Bar beli EduRun yang menempel di bawah layar ponsel. Muncul setelah hero lewat,
   hilang lagi saat bagian tiket atau footer terlihat, supaya tidak menutupi tombol lain. */
function BarBeli() {
  const buy = useCheckout();
  const [tampil, setTampil] = useState(false);
  useEffect(() => {
    const hero = document.querySelector(".hero");
    const lain = [...document.querySelectorAll("#tiket, .foot")];
    if (!hero || !("IntersectionObserver" in window)) return;
    const lihat = new Map();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => lihat.set(e.target, e.isIntersecting));
      setTampil(!lihat.get(hero) && !lain.some((el) => lihat.get(el)));
    }, { threshold: 0 });
    [hero, ...lain].forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    document.body.classList.toggle("ada-bar", tampil);
    return () => document.body.classList.remove("ada-bar");
  }, [tampil]);
  return (
    <div className={"bar-beli" + (tampil ? " on" : "")} aria-hidden={!tampil}>
      <div className="bar-beli-isi">
        <b>EduRun</b>
        <span>{rp(FUNRUN.harga)}, 2 Mei 2027</span>
      </div>
      <button className="btn" tabIndex={tampil ? 0 : -1} onClick={() => buy("funrun")}><Icon name="ticket" size={18} />Beli tiket</button>
    </div>
  );
}

export default function Home() {
  const { pref } = usePref();
  const simple = pref?.ui === "sederhana";
  const [active, setActive] = useState(LOMBA[0].id);
  const pilihLomba = (id) => { setActive(id); navigate("/#lomba"); };
  return (
    <>
      <Hero simple={simple} />
      {simple ? <LombaSederhana /> : <Lomba active={active} setActive={setActive} />}
      <Jadwal pilihLomba={pilihLomba} />
      <Puncak simple={simple} />
      <Tiket />
      <Bazar />
      <Lokasi />
      <Ajaran />
      <Sponsor />
      <FaqTeaser />
      <BarBeli />
    </>
  );
}
