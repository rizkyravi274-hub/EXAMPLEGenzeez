import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/* ---------------- API ---------------- */
export async function api(path, { method = "GET", body } = {}) {
  let r;
  try {
    r = await fetch("/api" + path, {
      method,
      credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("Tidak terhubung ke server. Periksa koneksi internet, lalu coba lagi."), { status: 0 });
  }
  const json = (r.headers.get("content-type") || "").includes("application/json");
  const data = json ? await r.json().catch(() => ({})) : {};
  if (!r.ok) {
    // Bukan JSON = jawaban bukan dari server API (mis. server API belum dijalankan, proxy Vite gagal)
    const pesan = data.error || (!json && r.status >= 500
      ? "Server API tidak menjawab. Pastikan server berjalan (npm run start), lalu coba lagi."
      : "Terjadi kesalahan. Coba lagi.");
    throw Object.assign(new Error(pesan), { status: r.status, ...data });
  }
  return data;
}

/* ---------------- Router (History API) ---------------- */
const lokasi = () => ({ path: window.location.pathname, hash: window.location.hash });

/* ---------------- Tautan penjual (?ref=KODE) ----------------
   Disimpan 30 hari di perangkat pembeli, lalu dikirim saat checkout agar pembelian
   tercatat atas nama penjual tersebut. */
const REF = "gz-ref";
(function tangkapRef() {
  try {
    const k = new URLSearchParams(window.location.search).get("ref");
    if (k && /^[a-z0-9-]{3,40}$/i.test(k)) localStorage.setItem(REF, JSON.stringify({ kode: k.toLowerCase(), t: Date.now() }));
  } catch { /* penyimpanan tidak tersedia */ }
})();
export function bacaRef() {
  try {
    const r = JSON.parse(localStorage.getItem(REF) || "null");
    return r && Date.now() - r.t < 30 * 864e5 ? r.kode : "";
  } catch { return ""; }
}

export function navigate(to, { replace = false } = {}) {
  const [p, h] = to.split("#");
  const path = p || window.location.pathname;
  if (path + (h ? "#" + h : "") === window.location.pathname + window.location.hash) {
    if (h) document.getElementById(h)?.scrollIntoView({ behavior: "smooth" });
    return;
  }
  window.history[replace ? "replaceState" : "pushState"]({}, "", path + (h ? "#" + h : ""));
  window.dispatchEvent(new Event("gz:nav"));
}

export function useRoute() {
  const [loc, setLoc] = useState(lokasi);
  useEffect(() => {
    const f = () => setLoc(lokasi());
    window.addEventListener("popstate", f);
    window.addEventListener("gz:nav", f);
    return () => { window.removeEventListener("popstate", f); window.removeEventListener("gz:nav", f); };
  }, []);
  // Setelah pindah halaman: gulir ke anchor atau ke atas
  useEffect(() => {
    const id = loc.hash.slice(1);
    requestAnimationFrame(() => {
      const el = id && document.getElementById(id);
      if (el) el.scrollIntoView();
      else window.scrollTo(0, 0);
    });
  }, [loc.path, loc.hash]);
  return loc;
}

export function Link({ to, children, onClick, ...rest }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

/* ---------------- Tema terang / gelap ---------------- */
export function useTheme() {
  const [pref, setPref] = useState(() => {
    try { return localStorage.getItem("gz-tema") || "system"; } catch { return "system"; }
  });
  useEffect(() => {
    const root = document.documentElement;
    if (pref === "system") delete root.dataset.theme;
    else root.dataset.theme = pref;
    try { pref === "system" ? localStorage.removeItem("gz-tema") : localStorage.setItem("gz-tema", pref); } catch { /* mode privat */ }
  }, [pref]);
  return [pref, setPref];
}

/* ---------------- Preferensi pengunjung ----------------
   Dipilih sekali saat situs pertama dibuka, lalu bisa diubah lewat tombol Pengaturan.
   Hanya disimpan di perangkat pengunjung (localStorage), tidak dikirim ke server.
   ui: "interaktif" | "sederhana" */
const PrefCtx = createContext(null);
const bacaPref = () => {
  try {
    const p = JSON.parse(localStorage.getItem("gz-pref") || "null");
    return p && ["interaktif", "sederhana"].includes(p.ui) ? { ui: p.ui } : null;
  } catch { return null; }
};
export function PrefProvider({ children }) {
  const [pref, setPref] = useState(bacaPref);
  const [buka, setBuka] = useState(false);
  useEffect(() => { document.documentElement.dataset.ui = pref?.ui || "interaktif"; }, [pref]);
  const simpan = useCallback((p) => {
    setPref(p); setBuka(false);
    try { localStorage.setItem("gz-pref", JSON.stringify(p)); } catch { /* mode privat: berlaku untuk kunjungan ini saja */ }
  }, []);
  const nilai = useMemo(() => ({ pref, simpan, bukaPengaturan: () => setBuka(true), tutup: () => setBuka(false), pengaturanTerbuka: buka }), [pref, simpan, buka]);
  return <PrefCtx.Provider value={nilai}>{children}</PrefCtx.Provider>;
}
export const usePref = () => useContext(PrefCtx);

/* ---------------- Akun ---------------- */
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = memuat
  const refresh = useCallback(() => api("/me").then((d) => setUser(d.user)).catch(() => setUser(null)), []);
  useEffect(() => { refresh(); }, [refresh]);
  const keluar = async () => { await api("/auth/keluar", { method: "POST" }).catch(() => {}); setUser(null); };
  return <AuthCtx.Provider value={{ user, setUser, refresh, keluar }}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);

/* ---------------- Checkout global ---------------- */
const CheckoutCtx = createContext(() => {});
export const CheckoutProvider = CheckoutCtx.Provider;
export const useCheckout = () => useContext(CheckoutCtx);

/* ---------------- Utilitas ---------------- */
export const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useCountdown(target) {
  const t = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const s = Math.max(0, Math.floor((t - now) / 1000));
  return [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
}

export const fmtTanggal = (s) =>
  s ? new Date(s.replace(" ", "T") + (s.includes("Z") || s.includes("+") ? "" : "Z")).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "";
