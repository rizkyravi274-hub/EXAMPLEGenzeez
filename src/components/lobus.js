// Bentuk lobus (kelopak) rafflesia. Dipakai oleh komponen Bloom DAN oleh tools/lukis-rafflesia.cjs,
// jadi lukisan dan area klik selalu sama persis.
//
// Kenapa berbentuk baji: pada Rafflesia arnoldii asli, lobus-lobusnya lebar dan saling menempel di sisi
// dari cincin tengah sampai kira-kira dua pertiga panjangnya, lalu ujungnya membulat dan terpisah oleh
// takik. Bentuk baji dengan sisi lurus yang mengarah ke pusat bunga membuat kelopak bersebelahan bisa
// berdempetan rapat tanpa saling tindih, dan tetap rapat saat bunga dibesar-kecilkan dari pusatnya.
//
// Supaya tidak simetris seperti hasil cetakan, tiap lobus punya lebar sudut sendiri, sumbunya sedikit
// miring di dalam jatahnya, panjang dan ujungnya berbeda. Total jatah sudut tetap 360°, jadi tidak ada
// yang menindih.
//
// Koordinat: pusat bunga (0,0), kelopak mengarah ke atas (y negatif). Satuan = satuan lukisan (VB 450).
export const LOBUS_PANGKAL = 34; // di bawah cakram (jari-jari cakram 68)
const LIPAT = 1;                 // derajat celah lipatan di tiap sisi

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const f = (n) => n.toFixed(1);

// Tata letak 6 lobus: lebar jatah (jumlah 360) dan geseran sumbu di dalam jatah
const LEBAR = [67, 53, 63, 56, 70, 51];
const GESER = [2.5, -2, 1.5, -3, -1.5, 2];

export function tataLobus(n = 6) {
  if (n !== 6) return Array.from({ length: n }, (_, i) => ({ a: (i * 360) / n, kiri: 180 / n - LIPAT, kanan: 180 / n - LIPAT }));
  let mulai = -LEBAR[0] / 2;
  return LEBAR.map((w, i) => {
    const o = GESER[i], t = { a: mulai + w / 2 + o, kiri: w / 2 + o - LIPAT, kanan: w / 2 - o - LIPAT };
    mulai += w;
    return t;
  });
}

// Ukuran tiap lobus (panjang sisi lurus, panjang ujung, miring ujung, kebulatan)
export function ukuranLobus(seed) {
  const r = rng(seed * 53 + 11);
  return { rs: 124 + r() * 24, rt: 188 + r() * 26, tx: (r() - 0.5) * 22, k: 22 + r() * 16, w: 46 + r() * 20, ww: 0.8 + r() * 0.4 };
}

export function bentukLobus(seed, kiri = 29, kanan = 29) {
  const { rs, rt, tx, k, w, ww } = ukuranLobus(seed);
  const al = (kiri * Math.PI) / 180, ar = (kanan * Math.PI) / 180;
  const r0 = LOBUS_PANGKAL;
  const L = [-Math.sin(al), -Math.cos(al)], R = [Math.sin(ar), -Math.cos(ar)];
  const BL = [L[0] * r0, L[1] * r0], BR = [R[0] * r0, R[1] * r0];
  // sisi lurus kiri dan kanan tidak sama panjang -> ujung condong
  const SL = [L[0] * rs, L[1] * rs], SR = [R[0] * rs * (2 - ww), R[1] * rs * (2 - ww)];
  const T = [tx, -rt];
  return `M${f(BL[0])} ${f(BL[1])}L${f(SL[0])} ${f(SL[1])}` +
    `C${f(SL[0] + L[0] * k)} ${f(SL[1] + L[1] * k)} ${f(T[0] - w * ww)} ${f(T[1])} ${f(T[0])} ${f(T[1])}` +
    `C${f(T[0] + w / ww)} ${f(T[1])} ${f(SR[0] + R[0] * k)} ${f(SR[1] + R[1] * k)} ${f(SR[0])} ${f(SR[1])}` +
    `L${f(BR[0])} ${f(BR[1])}Q0 ${f(-r0 * 0.86)} ${f(BL[0])} ${f(BL[1])}Z`;
}

// Titik ada di dalam lobus? (perkiraan, untuk menebar bintil saat melukis)
export function dalamLobus(x, y, seed, kiri = 29, kanan = 29) {
  const { rs, rt } = ukuranLobus(seed);
  const rr = Math.hypot(x, y);
  if (y >= 0 || rr < LOBUS_PANGKAL) return false;
  const sudut = (Math.atan2(x, -y) * 180) / Math.PI;
  if (sudut < -kiri || sudut > kanan) return false;
  const a = (Math.max(kiri, kanan) * Math.PI) / 180, cy = rs * Math.cos(a);
  if (-y <= cy) return true;
  const rx = rs * Math.sin(a), ry = rt - cy;
  return (x / rx) ** 2 + ((-y - cy) / ry) ** 2 < 1;
}
