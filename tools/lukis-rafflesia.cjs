// Melukis kelopak dan cakram rafflesia ke PNG transparan beresolusi tinggi.
// Bentuk kelopak diambil dari src/components/lobus.js (sama dengan yang dipakai komponen Bloom).
// Jalankan: node tools/lukis-rafflesia.cjs <folder-keluaran>, lalu ubah PNG ke WebP di public/rafflesia/.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
let bentukLobus, dalamLobus, tataLobus; // dimuat dari lobus.js (ESM) di bawah

// gumpalan halus tak beraturan (Catmull-Rom tertutup -> Bezier)
function gumpal(cx, cy, rx, ry, rot, r, n = 9, kasar = 0.3) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 1 - kasar / 2 + r() * kasar;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

// bintil: besar dan lonjong di tengah lobus, kecil di tepi; arah lonjong mengikuti sumbu kelopak
function bintil(seed, kiri, kanan) {
  const r = rng(seed * 97 + 13), out = [];
  let guard = 0;
  while (out.length < 64 && guard++ < 6000) {
    const x = (r() * 2 - 1) * 110, y = -46 - r() * 160;
    if (!dalamLobus(x * 1.08, y * 1.04 - 4, seed, kiri - 2, kanan - 2) || Math.hypot(x, y) < 62) continue; // jauhi tepi dan pangkal
    const e = Math.min(1, (x / 100) ** 2 + ((y + 132) / 82) ** 2);
    const tengah = 1 - Math.sqrt(e);
    const rad = 1.8 + r() * 2.4 + tengah * tengah * 10 * (0.55 + r() * 0.55);
    if (out.some((b) => Math.hypot(b.x - x, b.y - y) < b.r + rad + 2)) continue;
    const arah = Math.atan2(y + 20, x) + Math.PI / 2 + (r() - 0.5) * 0.7;
    out.push({ x, y, r: rad, d: gumpal(x, y, rad * (0.72 + r() * 0.2), rad * (1.05 + r() * 0.45), arah, r, 9, 0.34), terang: r() });
  }
  return out;
}

const FILTER = (s) => `
  <filter id="kulit" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="4" seed="${s}"/>
    <feDiffuseLighting surfaceScale="1.5" diffuseConstant="1" lighting-color="#fff"><feDistantLight azimuth="232" elevation="58"/></feDiffuseLighting>
    <feComponentTransfer><feFuncR type="linear" slope="1.9" intercept="-1.11"/><feFuncG type="linear" slope="1.9" intercept="-1.11"/><feFuncB type="linear" slope="1.9" intercept="-1.11"/></feComponentTransfer>
  </filter>
  <filter id="belang" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.011 0.016" numOctaves="3" seed="${s + 40}"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0.22  0 0 0 0 0.03  0 0 0 0 0.07  1.9 0 0 0 -0.72"/>
  </filter>
  <filter id="serat" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="${s + 7}"/>
    <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 -0.34"/>
  </filter>
  <filter id="bantal" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="19" result="b"/>
    <feDiffuseLighting in="b" surfaceScale="17" diffuseConstant="1" lighting-color="#fff" result="l"><feDistantLight azimuth="232" elevation="52"/></feDiffuseLighting>
    <feComponentTransfer in="l" result="r"><feFuncR type="linear" slope="1.5" intercept="-0.68"/><feFuncG type="linear" slope="1.5" intercept="-0.68"/><feFuncB type="linear" slope="1.5" intercept="-0.68"/></feComponentTransfer>
    <feComposite in="r" in2="SourceAlpha" operator="in"/>
  </filter>
  <filter id="timbul" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b"/>
    <feDiffuseLighting in="b" surfaceScale="5.5" diffuseConstant="1" lighting-color="#fff" result="l"><feDistantLight azimuth="232" elevation="50"/></feDiffuseLighting>
    <feComponentTransfer in="l" result="lr"><feFuncR type="linear" slope="0.55" intercept="0.09"/><feFuncG type="linear" slope="0.55" intercept="0.09"/><feFuncB type="linear" slope="0.55" intercept="0.09"/></feComponentTransfer>
    <feComposite in="lr" in2="SourceAlpha" operator="in" result="lc"/>
    <feBlend in="lc" in2="SourceGraphic" mode="hard-light" result="isi0"/>
    <feComposite in="isi0" in2="SourceAlpha" operator="in" result="isi"/>
    <feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="sb"/>
    <feOffset in="sb" dx="1" dy="1.8" result="so"/>
    <feFlood flood-color="#3a0a14" flood-opacity="0.5"/><feComposite in2="so" operator="in" result="bayang"/>
    <feMorphology in="SourceAlpha" operator="dilate" radius="0.9" result="tebal"/>
    <feGaussianBlur in="tebal" stdDeviation="1.1" result="tb"/>
    <feFlood flood-color="#4a0f18" flood-opacity="0.55"/><feComposite in2="tb" operator="in" result="tepi"/>
    <feMerge><feMergeNode in="bayang"/><feMergeNode in="tepi"/><feMergeNode in="isi"/></feMerge>
  </filter>
  <filter id="jatuh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="tebal" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="15"/></filter>
  <filter id="lembut" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="halus" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter>`;

function kelopak(i) {
  const t = tataLobus(6)[i], d = bentukLobus(i + 1, t.kiri, t.kanan), r = rng(i * 131 + 5);
  const urat = [-0.8, -0.52, -0.26, 0, 0.26, 0.52, 0.8].map((t) => {
    const x1 = t * 98 + (r() - 0.5) * 8, y1 = -200 + Math.abs(t) * 52;
    return `<path d="M${(t * 22).toFixed(1)} -46Q${(t * 80).toFixed(1)} ${-(112 + r() * 16).toFixed(0)} ${x1.toFixed(1)} ${y1.toFixed(1)}"/>`;
  }).join('');
  const b = bintil(i + 1, t.kiri, t.kanan);
  return `<svg xmlns="http://www.w3.org/2000/svg" id="art" viewBox="-165 -252 330 262" width="330" height="262">
  <defs>${FILTER(i * 9 + 3)}
    <path id="L" d="${d}"/><clipPath id="c"><use href="#L"/></clipPath>
    <radialGradient id="daging" gradientUnits="userSpaceOnUse" cx="-26" cy="-150" r="178" fx="-44" fy="-170">
      <stop offset="0" stop-color="#d0563f"/><stop offset=".38" stop-color="#b53c31"/><stop offset=".74" stop-color="#8b2427"/><stop offset="1" stop-color="#5a141d"/>
    </radialGradient>
    <linearGradient id="pangkal" gradientUnits="userSpaceOnUse" x1="0" y1="-36" x2="0" y2="-128">
      <stop offset="0" stop-color="#1d050d" stop-opacity=".92"/><stop offset=".42" stop-color="#3a0a15" stop-opacity=".42"/><stop offset="1" stop-color="#3a0a15" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="kilau" gradientUnits="userSpaceOnUse" x1="-110" y1="-205" x2="60" y2="-60">
      <stop offset="0" stop-color="#ffd7c2" stop-opacity=".4"/><stop offset=".35" stop-color="#ffd7c2" stop-opacity=".1"/><stop offset="1" stop-color="#ffd7c2" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <use href="#L" transform="translate(3 10)" fill="#07030f" opacity=".5" filter="url(#jatuh)"/>
  <g clip-path="url(#c)">
    <use href="#L" fill="url(#daging)"/>
    <rect x="-165" y="-252" width="330" height="262" filter="url(#belang)" opacity=".5"/>
    <rect x="-165" y="-252" width="330" height="262" filter="url(#kulit)" style="mix-blend-mode:soft-light" opacity=".7"/>
    <g fill="none" stroke="#4b0f1a" stroke-width="3.4" stroke-linecap="round" opacity=".3" filter="url(#halus)">${urat}</g>
    <use href="#L" fill="none" stroke="#18040a" stroke-width="40" transform="translate(-11 -14)" opacity=".5" filter="url(#tebal)"/>
    <use href="#L" fill="none" stroke="#ffb89c" stroke-width="30" transform="translate(10 13)" opacity=".3" filter="url(#tebal)" style="mix-blend-mode:screen"/>
    <use href="#L" fill="url(#pangkal)"/>
    <use href="#L" fill="none" stroke="#2a0710" stroke-width="13" opacity=".5" filter="url(#lembut)"/>
    <use href="#L" fill="none" stroke="url(#kilau)" stroke-width="5" transform="translate(2.4 3)" filter="url(#halus)"/>
    <g filter="url(#timbul)">
      ${b.map((w) => `<path d="${w.d}" fill="${w.terang > 0.6 ? '#fbeadb' : w.terang > 0.25 ? '#f5dcc9' : '#efcbb8'}"/>`).join('')}
    </g>
    <rect x="-165" y="-252" width="330" height="262" filter="url(#serat)" style="mix-blend-mode:multiply" opacity=".5"/>
  </g>
  <use href="#L" fill="none" stroke="#3a0b14" stroke-width="1.6" opacity=".85"/>
</svg>`;
}

function cakram() {
  const r = rng(4242);
  const bintik = [];
  [[52, 22, 3.6], [61.5, 30, 2.2]].forEach(([rad, n, s], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.14 + (r() - 0.5) * 0.1, rr = rad + (r() - 0.5) * 3, sz = s * (0.75 + r() * 0.6);
      bintik.push(gumpal(Math.cos(a) * rr, Math.sin(a) * rr, sz, sz * (0.8 + r() * 0.3), a, r, 8, 0.3));
    }
  });
  const duri = [];
  [[0, 1], [9.5, 7], [18.5, 12], [27, 17]].forEach(([rad, n], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.5 + (r() - 0.5) * 0.25;
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad, len = 5 + r() * 3.5;
      // duri berdiri condong keluar: pangkal gelap, ujung terang
      duri.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(Math.cos(a) * len * 0.5 - 1.2).toFixed(1)} ${(Math.sin(a) * len * 0.5 - len * 0.9).toFixed(1)}" />`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" id="art" viewBox="-92 -92 184 190" width="184" height="190">
  <defs>${FILTER(77)}
    <path id="C" fill-rule="evenodd" d="M0-68A68 68 0 1 0 0 68A68 68 0 1 0 0-68ZM0-41A41 41 0 1 1 0 41A41 41 0 1 1 0-41Z"/>
    <clipPath id="cc"><use href="#C" clip-rule="evenodd"/></clipPath>
    <clipPath id="lub"><circle r="41.5"/></clipPath>
    <radialGradient id="cincin" gradientUnits="userSpaceOnUse" cx="-14" cy="-20" r="92"><stop offset=".3" stop-color="#d9644a"/><stop offset=".62" stop-color="#b03a31"/><stop offset="1" stop-color="#6a1820"/></radialGradient>
    <radialGradient id="sumur" gradientUnits="userSpaceOnUse" cx="6" cy="10" r="46"><stop offset="0" stop-color="#5a1722"/><stop offset=".55" stop-color="#33090f"/><stop offset="1" stop-color="#150308"/></radialGradient>
  </defs>
  <circle r="68" cx="2" cy="9" fill="#07030f" opacity=".6" filter="url(#jatuh)"/>
  <circle r="42" fill="url(#sumur)"/>
  <g clip-path="url(#lub)">
    <circle r="29" fill="#6b1b25"/><circle r="29" fill="none" stroke="#1a0409" stroke-width="2" opacity=".6"/>
    <g fill="none" stroke="#f0d8c6" stroke-width="2.3" stroke-linecap="round" filter="url(#timbul)">${duri.join('')}</g>
    <circle r="48" cx="-5" cy="-8" fill="none" stroke="#0c0205" stroke-width="16" opacity=".78" filter="url(#lembut)"/>
  </g>
  <g clip-path="url(#cc)">
    <use href="#C" fill="url(#cincin)"/>
    <rect x="-92" y="-92" width="184" height="190" filter="url(#kulit)" style="mix-blend-mode:soft-light" opacity=".6"/>
    <use href="#C" fill="none" stroke="#18040a" stroke-width="14" transform="translate(-4 -5)" opacity=".55" filter="url(#lembut)"/>
    <use href="#C" fill="none" stroke="#ffc4aa" stroke-width="10" transform="translate(4 5)" opacity=".4" filter="url(#lembut)" style="mix-blend-mode:screen"/>
    <g filter="url(#timbul)">${bintik.map((d, k) => `<path d="${d}" fill="${k % 3 ? '#fbeada' : '#f2d6c3'}"/>`).join('')}</g>
    <rect x="-92" y="-92" width="184" height="190" filter="url(#serat)" style="mix-blend-mode:multiply" opacity=".45"/>
  </g>
  <circle r="68" fill="none" stroke="#3a0b14" stroke-width="1.6" opacity=".85"/>
  <circle r="41" fill="none" stroke="#2a0710" stroke-width="1.8" opacity=".9"/>
  <circle r="42.6" fill="none" stroke="#ffd7c2" stroke-width="1.3" opacity=".35" stroke-dasharray="70 198" transform="rotate(170)"/>
</svg>`;
}

(async () => {
  ({ bentukLobus, dalamLobus, tataLobus } = await import(require('path').resolve(__dirname, '../src/components/lobus.js')));
  const b = await chromium.launch();
  const p = await (await b.newContext({ deviceScaleFactor: 3 })).newPage();
  const simpan = async (svg, nama) => {
    await p.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
    await p.locator('#art').screenshot({ path: `${OUT}/${nama}.png`, omitBackground: true });
  };
  for (let i = 0; i < 6; i++) await simpan(kelopak(i), 'petal-' + i);
  await simpan(cakram(), 'disc');
  // pratinjau gabungan untuk diperiksa
  const html = `<body style="margin:0;background:#17124a"><div id="art" style="position:relative;width:520px;height:520px">` +
    [0, 1, 2, 3, 4, 5].map((i) => `<img src="file://${OUT}/petal-${i}.png" style="position:absolute;left:${260 - 165}px;top:${260 - 252}px;width:330px;height:262px;transform-origin:165px 252px;transform:rotate(${tataLobus(6)[i].a}deg)">`).join('') +
    `<img src="file://${OUT}/disc.png" style="position:absolute;left:${260 - 92}px;top:${260 - 92}px;width:184px;height:190px"></div></body>`;
  fs.writeFileSync(`${OUT}/pratinjau.html`, html);
  await p.goto(`file://${OUT}/pratinjau.html`);
  await p.locator('#art').screenshot({ path: `${OUT}/pratinjau.png` });
  await b.close();
})();
