import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bentukLobus, tataLobus } from "./lobus.js";

/* Bunga pemilih lomba. Rafflesia arnoldii aslinya berlobus lima; di sini jumlah kelopak mengikuti jumlah lomba. Lobus perigon tebal berbintil krem, cincin diafragma
   berbintik, dan lubang cakram berisi duri (processes). Lukisannya ada di public/rafflesia/;
   komponen ini mengatur putaran, pemilihan kelopak, dan foto lomba. */

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;





/* Bunga dibangun sebagai lapisan 3D sungguhan, bukan satu gambar yang dimiringkan:
   - tiap kelopak adalah lapisan sendiri yang melengkung naik dari pangkalnya (rotateX),
     jadi saat bunga dimiringkan, ujung kelopak dan pangkalnya ada di kedalaman berbeda;
   - cakram tengah lebih dekat ke penonton daripada kelopak;
   - bayangan ada jauh di belakang, di "lantai" panggung.
   Bunga masuk dari kanan saat bagiannya terlihat di layar, kuncup dulu lalu mekar.
   `face` = arah kelopak aktif dalam derajat: 0 ke atas, -90 ke kiri. */
const VB = 450; // lebar kanvas bunga dalam satuan lukisan; pusat bunga di tengah
const PETAL = { w: 330, h: 262, ox: 165, oy: 252 }; // kotak lukisan kelopak & titik pusat bunga di dalamnya
const pct = (n) => (n / VB) * 100 + "%";

export function Bloom({ items, active, onSelect, face = 0, label = "Rafflesia: pilih lomba" }) {
  const [masuk, setMasuk] = useState(false);
  const [rot, setRot] = useState(face + 140);
  const [hover, setHover] = useState(null);
  const [gelombang, setGelombang] = useState({ n: 0, dari: 0 });
  const wrap = useRef(null);
  const cahaya = useRef(-45); // arah datang cahaya (derajat, 0 = atas, searah jarum jam)

  // Cahaya: tiap kelopak diberi kilau dan bayangan sesuai arah hadapnya terhadap sumber cahaya.
  // Bunga berputar atau kursor bergerak -> kilau berpindah, jadi bunga terasa bervolume, bukan gambar datar.
  const terangi = useCallback((r = rot) => {
    const el = wrap.current;
    if (!el) return;
    el.querySelectorAll(".petal").forEach((node, i) => {
      const p = data[i];
      if (!p) return;
      const phi = ((cahaya.current - (p.a + r)) * Math.PI) / 180;
      node.style.setProperty("--lx", (Math.sin(phi) * 190).toFixed(1) + "px");
      node.style.setProperty("--ly", (-Math.cos(phi) * 190).toFixed(1) + "px");
      node.style.setProperty("--gelap", ((1 - Math.cos(phi)) * 0.17).toFixed(3));
    });
  }, [rot]); // eslint-disable-line

  const data = useMemo(() => { const tata = tataLobus(items.length); return items.map((it, i) => ({
    ...it,
    a: tata[i].a,                             // tiap lobus punya jatah sudut sendiri (lihat lobus.js)
    curl: -5 - rng(i + 21)() * 3,             // lengkung kecil; lengkung besar membuat sisi baji melebar dan menindih
    s0: 0.93 + rng(i + 33)() * 0.11,          // ukuran tiap lobus beda sedikit; diskalakan dari pusat jadi tetap tidak menindih
    bentuk: bentukLobus((i % 6) + 1, tata[i].kiri, tata[i].kanan),
    gambar: `/rafflesia/petal-${i % 6}.webp`,
  })); }, [items]);

  // Mekar saat bagian lomba masuk layar
  useEffect(() => {
    const el = wrap.current;
    if (!el || !("IntersectionObserver" in window)) { setMasuk(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setMasuk(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Putar bunga agar kelopak aktif menghadap arah `face`, lewat jalur terpendek
  useEffect(() => {
    if (!masuk) return;
    const i = items.findIndex((x) => x.id === active);
    if (i < 0) return;
    setRot((cur) => {
      const target = -data[i].a + face;
      const d = ((target - cur) % 360 + 540) % 360 - 180;
      return cur + d;
    });
  }, [active, items, data, face, masuk]);

  useEffect(() => { terangi(rot); }, [rot, terangi]);

  // Gelombang: saat lomba dipilih, kelopak mengembang bergantian mulai dari yang dipilih
  const pertama = useRef(true);
  useEffect(() => {
    if (pertama.current) { pertama.current = false; return; }
    const i = items.findIndex((x) => x.id === active);
    setGelombang((g) => ({ n: g.n + 1, dari: i < 0 ? -1 : i }));
  }, [active, items]);

  const tilt = (e) => {
    const el = wrap.current;
    if (!el || e.pointerType === "touch") return;
    const b = el.getBoundingClientRect();
    el.style.setProperty("--tx", (((e.clientY - b.top) / b.height - 0.5) * -10).toFixed(2) + "deg");
    el.style.setProperty("--ty", (((e.clientX - b.left) / b.width - 0.5) * 10).toFixed(2) + "deg");
    // cahaya datang dari arah kursor
    cahaya.current = (Math.atan2(e.clientX - (b.left + b.width / 2), -(e.clientY - (b.top + b.height / 2))) * 180) / Math.PI;
    terangi();
  };
  const untilt = () => { wrap.current?.style.setProperty("--tx", "0deg"); wrap.current?.style.setProperty("--ty", "0deg"); };


  return (
    <div className={"bloom" + (masuk ? " masuk" : "") + (active ? " has-active" : "")} ref={wrap} onPointerMove={tilt} onPointerLeave={untilt} style={{ "--rot": rot + "deg" }}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <radialGradient id="bloom-kilau">
            <stop offset="0" stopColor="#ffe6d6" stopOpacity="0.45" />
            <stop offset="0.45" stopColor="#ffd2bd" stopOpacity="0.16" />
            <stop offset="1" stopColor="#ffd2bd" stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      <div className="bloom-tilt">
        <div className="bloom-floor" aria-hidden="true" />
        <div className="bloom-rot" role="img" aria-label="Ilustrasi bunga Rafflesia arnoldii yang sedang mekar">
          {data.map((p, i) => {
            const on = active === p.id;
            return (
              <div
                key={p.id}
                className={"petal" + (on ? " on" : "") + (hover === p.id ? " hover" : "") + (gelombang.n ? " gel" + (gelombang.n % 2) : "")}
                style={{
                  left: pct(VB / 2 - PETAL.ox), top: pct(VB / 2 - PETAL.oy), width: pct(PETAL.w), height: pct(PETAL.h),
                  "--a": p.a + "deg", "--sx": p.sx, "--curl0": p.curl + "deg", "--i": i,
                  "--hue": `var(--${p.warna})`,
                  "--nd": (-(p.a % 97) / 13).toFixed(2) + "s", "--nt": (5.2 + (i % 4) * 0.45).toFixed(2) + "s",
                  "--s0": p.s0,
                  // jarak (dalam kelopak) dari kelopak yang dipilih -> jeda gelombang
                  "--wd": (gelombang.dari < 0 ? 3 : Math.min((i - gelombang.dari + items.length) % items.length, (gelombang.dari - i + items.length) % items.length)) * 0.09 + "s",
                }}
                aria-hidden="true"
              >
                <svg viewBox={`${-PETAL.ox} ${-PETAL.oy} ${PETAL.w} ${PETAL.h}`} className="petal-svg">
                  <image className="petal-skin" href={p.gambar} x={-PETAL.ox} y={-PETAL.oy} width={PETAL.w} height={PETAL.h} />
                  <path d={p.bentuk} className="petal-tint" />
                  <clipPath id={"lb" + i}><path d={p.bentuk} /></clipPath>
                  <g clipPath={`url(#lb${i})`} className="petal-cahaya">
                    <circle className="petal-kilau" r="200" />
                    <path d={p.bentuk} className="petal-bayang" />
                  </g>
                  <path d={p.bentuk} className="petal-ring" />
                  {/* area klik mengikuti bentuk kelopak, bukan kotak gambar */}
                  <path d={p.bentuk} className="petal-hit" onClick={() => onSelect(p.id)} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)} />
                </svg>
              </div>
            );
          })}
          <div className={"disc" + (active === "konser" ? " on" : "")} style={{ left: pct(VB / 2 - 92), top: pct(VB / 2 - 92), width: pct(184), height: pct(190) }} aria-hidden="true">
            <svg viewBox="-92 -92 184 190" className="petal-svg">
              <image href="/rafflesia/disc.webp" x="-92" y="-92" width="184" height="190" />
              <circle r="68" className="petal-hit" onClick={() => onSelect("konser")} />
            </svg>
          </div>
        </div>

        <div className="bloom-labels" aria-label={label} role="group">
          {data.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={"petal-label c-" + p.warna + (active === p.id ? " on" : "")}
              style={{ "--a": p.a + "deg", "--d": 900 + i * 90 + "ms" }}
              aria-pressed={active === p.id}
              onClick={() => onSelect(p.id)}
              onPointerEnter={() => setHover(p.id)}
              onPointerLeave={() => setHover(null)}
            >
              <span>{p.label || p.nama}</span>
            </button>
          ))}
          <button type="button" className={"disc-label" + (active === "konser" ? " on" : "")} aria-pressed={active === "konser"} onClick={() => onSelect("konser")}>
            <span>Konser 2 Mei</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// Lambang kecil untuk logo, favicon, dan stiker
const KELOPAK = "M-10-10C-24-14-30-30-25-40C-20-49-8-52 0-51C8-52 20-49 25-40C30-30 24-14 10-10Z";
export function RafflesiaMark({ size = 32, className = "" }) {
  return <img className={"mark " + className} src={size > 96 ? "/rafflesia/mark.webp" : "/rafflesia/mark-kecil.webp"} width={size} height={size} alt="" aria-hidden="true" decoding="async" />;
}

/* Tabut Bengkulu: menara bertingkat yang diarak tiap perayaan Tabut. Digambar sebagai siluet. */
export function Tabut({ size = 64, className = "" }) {
  return (
    <svg className={"tabut " + className} height={size} width={size * 0.6} viewBox="0 0 120 200" fill="currentColor" aria-hidden="true">
      {/* puncak: tiang, bulan sabit, kubah */}
      <path d="M58.500 0h3v13h-3z" />
      <path d="M60 11c-5 0-9 3.600-9 8.500 0 3.100 1.600 5.800 4.100 7.300-1-1.400-1.500-3-1.500-4.800 0-4.400 3.300-8 7.900-8.600-.5-.300-1-.400-1.500-.400Z" />
      <path d="M60 24c9 5 15 11 15 19 0 4-2 7-4 9H49c-2-2-4-5-4-9 0-8 6-14 15-19Z" />
      {/* tingkat tiga */}
      <path fillRule="evenodd" d="M42 52h36l4 6H38Zm2 8h32v24H44Zm10 24V72a6 6 0 0 1 12 0v12Z" />
      <path d="M36 62l4-9 4 9ZM76 62l4-9 4 9Z" />
      {/* tingkat dua */}
      <path fillRule="evenodd" d="M30 84h60l5 7H25Zm3 9h54v32H33Zm8 32v-14a6.500 6.500 0 0 1 13 0v14Zm25 0v-14a6.500 6.500 0 0 1 13 0v14Z" />
      <path d="M22 95l5-12 5 12ZM88 95l5-12 5 12Z" />
      {/* tingkat satu */}
      <path fillRule="evenodd" d="M16 125h88l6 8H10Zm3 10h82v42H19Zm8 42v-18a7 7 0 0 1 14 0v18Zm26 0v-22a7 7 0 0 1 14 0v22Zm26 0v-18a7 7 0 0 1 14 0v18Z" />
      <path d="M7 137l6-14 6 14ZM101 137l6-14 6 14Z" />
      {/* alas */}
      <path d="M8 177h104v8H8ZM0 187h120v13H0Z" />
    </svg>
  );
}

/* Gambar kecil untuk tiap lomba. Kanvas 64, garis tebal, mengikuti warna teks. */
const G = {
  funrun: <><rect x="9" y="14" width="46" height="36" rx="6" /><circle cx="16" cy="21" r="1.6" fill="currentColor" /><circle cx="48" cy="21" r="1.6" fill="currentColor" /><path d="M32 23.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z" fill="currentColor" stroke="none" /></>,
  taekwondo: <><path d="M6 24h52v12H6z" /><path d="M25 24h14v12H25z" fill="currentColor" /><path d="M27 36l-9 20M37 36l9 20" /></>,
  mewarnai: <><path d="M40 8l10 10L22 46l-12 4 4-12Z" /><path d="M35 13l10 10" /><path d="M14 38l6 6" /><path d="M8 58c8-4 16 2 24-2s14-2 20 0" /></>,
  lcc: <><path d="M23 42c-6-4-9-9-9-16a18 18 0 0 1 36 0c0 7-3 12-9 16v5H23Z" /><path d="M25 56h14" /><path d="M32 30v10M27 30h10" /></>,
  // cosplay: tokoh berjubah mengangkat pedang, jubah berkibar, kilau bintang
  cosplay: <><circle cx="24" cy="13" r="6" /><path d="M18 23c-5 10-7 21-9 33h29c-1-12-4-23-8-33Z" /><path d="M30 25c9 3 17 11 22 25" /><path d="M31 31 53 9M34 22l7 7" /><path d="M10 6l1.500 3.500L15 11l-3.500 1.500L10 16l-1.500-3.500L5 11l3.500-1.500Z" fill="currentColor" stroke="none" /></>,
  beyblade: <><circle cx="32" cy="32" r="7" /><path d="M32 9c11 0 18 6 21 14l-14 3" /><path d="M52 43c-5 10-14 13-22 12l4-14" /><path d="M12 44c-6-9-4-18 1-25l10 10" /></>,
  konser: <><path d="M24 44V14l26-5v29" /><circle cx="17" cy="45" r="7" /><circle cx="43" cy="39" r="7" /></>,
  bazar: <><path d="M8 26l5-14h38l5 14" /><path d="M8 26c0 4 3 7 8 7s8-3 8-7c0 4 3 7 8 7s8-3 8-7c0 4 3 7 8 7s8-3 8-7" /><path d="M13 33v21h38V33M26 54V42h12v12" /></>,
};

export function Glyph({ name, size = 48, className = "" }) {
  return (
    <svg className={"glyph " + className} width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {G[name]}
    </svg>
  );
}

/* Tabut yang sedang diarak: menara bertingkat dari rangka bambu berbalut kain dan kertas hias,
   dengan rumbai di tiap tepian, umbul-umbul di menara kecil, payung bertingkat, dan bunga kertas di puncak.
   Digambar satu warna (currentColor) dengan beberapa tingkat ketebalan, supaya tetap samar di latar.
   Bagian yang bergerak: menara terangkat-turun seperti dipikul (.tb-arak), rumbai berayun (.tb-rumbai),
   umbul-umbul berkibar (.tb-panji), bunga puncak berputar pelan (.tb-bunga).
   `fase` menggeser waktu gerak supaya beberapa tabut tidak bergerak serempak. */
function rumbai(x1, x2, y, n, tinggi) {
  const lebar = (x2 - x1) / n;
  return Array.from({ length: n }, (_, i) => {
    const x = x1 + i * lebar;
    return <path key={i} style={{ "--rd": (i % 4) * -0.17 + "s" }} d={`M${x} ${y}h${lebar}l${-lebar / 2} ${tinggi}Z`} />;
  });
}
// panel kain berhias jalinan belah ketupat
function panel(x, y, w, h) {
  const d = [];
  const n = Math.max(2, Math.round(w / 10));
  for (let i = 0; i <= n; i++) {
    const t = x + (i * w) / n;
    d.push(`M${t} ${y}L${t + w / n} ${y + h / 2}L${t} ${y + h}`);
  }
  return d.join("");
}
function umbul(x, y1, y2, ke = 1) {
  return (
    <g>
      <path className="tb-a" d={`M${x - 1} ${y1}h2V${y2}h-2Z`} />
      <path className="tb-panji tb-b" style={{ "--pd": (x % 3) * -0.3 + "s" }} d={`M${x} ${y1}c${ke * 8} 2 ${ke * 12} 1 ${ke * 20} 5c${-ke * 8} 2 ${-ke * 12} 3 ${-ke * 20} 9Z`} />
    </g>
  );
}
function bungaKertas(cx, cy, r) {
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4, x = cx + Math.sin(a) * r * 0.6, y = cy - Math.cos(a) * r * 0.6;
    return <ellipse key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} rx={r * 0.32} ry={r * 0.5} transform={`rotate(${i * 45} ${x.toFixed(1)} ${y.toFixed(1)})`} />;
  });
}
export function TabutHias({ size = 300, fase = 0, className = "" }) {
  return (
    <svg className={"tabut-hias " + className} width={size * (160 / 300)} height={size} viewBox="0 -4 160 304" aria-hidden="true" style={{ "--fase": fase + "s" }}>
      <g className="tb-arak">
        {/* pikulan */}
        <path className="tb-a" d="M0 272h160v5H0ZM12 283h136v4H12Z" />
        {/* kaki / dasar */}
        <path className="tb-a" d="M24 246h112v26H24Z" />
        <path className="tb-c" d={panel(28, 251, 104, 16)} fill="none" strokeWidth="1.6" />
        {/* tingkat satu: kotak lebar berpanel */}
        <path className="tb-b" d="M30 190h100v56H30Z" />
        <path className="tb-a" d="M38 198h24v40H38ZM68 198h24v40H68ZM98 198h24v40H98Z" opacity=".55" />
        <path className="tb-c" d={panel(38, 198, 24, 40) + panel(68, 198, 24, 40) + panel(98, 198, 24, 40)} fill="none" strokeWidth="1.3" />
        <path className="tb-a" d="M20 180h120l-8 10H28Z" />
        <g className="tb-rumbai tb-b">{rumbai(26, 134, 190, 12, 10)}</g>
        {umbul(24, 150, 246, -1)}
        {umbul(136, 150, 246, 1)}
        {/* tingkat dua */}
        <path className="tb-a" d="M42 134h76v46H42Z" />
        <path className="tb-b" d="M50 142h26v30H50ZM84 142h26v30H84Z" opacity=".75" />
        <path className="tb-c" d={panel(50, 142, 26, 30) + panel(84, 142, 26, 30)} fill="none" strokeWidth="1.2" />
        <path className="tb-a" d="M34 125h92l-7 9H41Z" />
        <g className="tb-rumbai tb-b">{rumbai(40, 120, 134, 10, 9)}</g>
        {umbul(42, 98, 134, -1)}
        {umbul(118, 98, 134, 1)}
        {/* tingkat tiga, ramping */}
        <path className="tb-b" d="M56 90h48v35H56Z" />
        <path className="tb-a" d="M64 97h32v22H64Z" opacity=".6" />
        <path className="tb-a" d="M50 82h60l-6 8H56Z" />
        <g className="tb-rumbai tb-b">{rumbai(54, 106, 90, 7, 8)}</g>
        {/* payung bertingkat */}
        <path className="tb-a" d="M79 36h2v46h-2Z" />
        <path className="tb-b" d="M56 76c6-9 16-13 24-13s18 4 24 13Z" />
        <path className="tb-a" d="M62 62c5-7 12-10 18-10s13 3 18 10Z" />
        <path className="tb-b" d="M68 49c4-5 8-7 12-7s8 2 12 7Z" />
        {/* bunga kertas di puncak */}
        <g className="tb-bunga tb-b">{bungaKertas(80, 22, 18)}</g>
        <circle className="tb-a" cx="80" cy="22" r="5" />
      </g>
    </svg>
  );
}

/* Stadion Semarak sebagai gambar garis: tampak depan tribun utama seperti sketsa arsitek.
   Atap kantilever dengan rangka zig-zag, papan nama di lisplang, deret kursi berisi penonton,
   pintu masuk di dinding bawah, dua menara lampu berangka kisi, dan lintasan lari di depan.
   Satu ketebalan garis (currentColor); merah hanya di lisplang dan bendera, emas di lampu. */
export function Stadion({ width = 260, className = "" }) {
  const r = rng(707);
  const menara = (x, ke) => {
    const kisi = [];
    for (let y = 98; y > 26; y -= 9) {
      const w1 = 3 + (y - 22) * 0.06, w2 = 3 + (y - 9 - 22) * 0.06;
      kisi.push(`M${x - w1} ${y}L${x + w2} ${y - 9}M${x + w1} ${y}L${x - w2} ${y - 9}`);
    }
    return (
      <g>
        <path d={`M${x - 8} 100L${x - 3} 24M${x + 8} 100L${x + 3} 24` + kisi.join("")} />
        <path d={`M${x - 13} 10h26v14h-26Z`} />
        <g className="st-lampu" style={{ "--ld": ke * -0.6 + "s" }}>
          {[0, 1].flatMap((b) => [0, 1, 2, 3].map((k) => <rect key={b + "-" + k} x={x - 11 + k * 5.7} y={12 + b * 6} width="4.2" height="4.2" rx="1" fill="var(--st-lampu, #e8b54a)" stroke="none" />))}
        </g>
      </g>
    );
  };
  // penonton: garis tegak pendek tak beraturan di tiap deret
  const penonton = [];
  for (let row = 0; row < 5; row++) {
    const y = 64 + row * 6;
    for (let x = 58 + r() * 4; x < 202; x += 2.6 + r() * 3.4) {
      if (r() < 0.22) continue;
      penonton.push(`M${x.toFixed(1)} ${y}v${(-1.6 - r() * 1.6).toFixed(1)}`);
    }
  }
  return (
    <svg className={"stadion " + className} width={width} height={width * (116 / 260)} viewBox="0 0 260 116" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {/* bidang kertas di belakang gambar supaya motif latar tidak menembus */}
      <path d="M8 4h244v108H8Z" fill="var(--st-bidang, var(--paper))" stroke="none" />
      {menara(20, 0)}{menara(240, 1)}
      {/* atap kantilever + rangka */}
      <path d="M40 38h180M44 46h172" />
      <path d={Array.from({ length: 22 }, (_, i) => `${i ? "L" : "M"}${44 + i * 8.2} ${i % 2 ? 46 : 38}`).join("")} strokeWidth="1" />
      <path d="M40 38v-6h180v6" />
      <path className="st-lis" d="M40 32h180" strokeWidth="2.4" />
      <text x="130" y="30" textAnchor="middle" fill="currentColor" stroke="none" style={{ font: "800 7px var(--display)", letterSpacing: "0.22em" }}>STADION SEMARAK</text>
      {/* tiang belakang */}
      <path d="M52 46v54M96 46v12M130 46v12M164 46v12M208 46v54" />
      {/* deret kursi */}
      <path d={[0, 1, 2, 3, 4, 5].map((k) => `M${54 - k * 0} ${58 + k * 6}h${152}`).join("")} strokeWidth="1" />
      <path d={penonton.join("")} strokeWidth="1.2" opacity=".7" />
      {/* dinding bawah + pintu */}
      <path d="M48 88h164v12H48Z" />
      <path d="M70 100v-7h10v7M104 100v-7h10v7M146 100v-7h10v7M180 100v-7h10v7" />
      {/* bendera di atap */}
      <path d="M56 32V14M204 32V14" />
      <path className="st-bendera" d="M56 14c4 1 7 0 11 2-4 2-7 1-11 3Z" fill="var(--brand)" stroke="none" />
      <path className="st-bendera" style={{ animationDelay: "-0.45s" }} d="M204 14c4 1 7 0 11 2-4 2-7 1-11 3Z" fill="var(--brand)" stroke="none" />
      {/* tanah + lintasan lari */}
      <path d="M2 100h256" strokeWidth="1.8" />
      <path d="M6 105c60-3 188-3 248 0M14 110c60-3 172-3 232 0" strokeWidth="1" opacity=".55" strokeDasharray="1 0" />
    </svg>
  );
}
