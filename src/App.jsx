import { useCallback, useEffect, useState } from "react";
import { AuthProvider, CheckoutProvider, PrefProvider, useRoute } from "./lib/core.jsx";
import Sambutan, { TombolWa } from "./components/Sambutan.jsx";
import Admin from "./pages/Admin.jsx";
import Penjual from "./pages/Penjual.jsx";
import Simulasi from "./pages/Simulasi.jsx";
import HalamanVerifikasi from "./pages/Verifikasi.jsx";
import { DaftarArtis, DetailArtis } from "./pages/Artis.jsx";
import { Header, Footer, CookieNote } from "./components/Chrome.jsx";
import Checkout from "./components/Checkout.jsx";
import Home from "./pages/Home.jsx";
import Bazar from "./pages/Bazar.jsx";
import { Akun, Bantuan, Legal, Masuk, NotFound } from "./pages/Pages.jsx";

const JUDUL = {
  "/": "Student Fest & Bengkulu Culture 2027, Hardiknas",
  "/akun": "Akun saya",
  "/masuk": "Masuk",
  "/daftar": "Daftar akun",
  "/bantuan": "Pusat Bantuan",
  "/bazar": "Daftar Bazar",
  "/artis": "Bintang Tamu",
  "/admin": "Dashboard Panitia",
  "/penjual": "Dashboard Penjual",
  "/verifikasi": "Verifikasi email",
  "/privasi": "Kebijakan Privasi",
  "/syarat": "Syarat & Ketentuan",
  "/refund": "Kebijakan Refund",
};

function Page({ path }) {
  if (path.startsWith("/simulasi-bayar/")) return <Simulasi id={path.split("/")[2]} />;
  if (path.startsWith("/artis/")) return <DetailArtis slug={path.slice(7).replace(/\/$/, "")} />;
  switch (path) {
    case "/artis": return <DaftarArtis />;
    case "/verifikasi": return <HalamanVerifikasi />;
    case "/": return <Home />;
    case "/akun": return <Akun />;
    case "/masuk": return <Masuk mode="masuk" />;
    case "/daftar": return <Masuk mode="daftar" />;
    case "/bantuan": return <Bantuan />;
    case "/bazar": return <Bazar />;
    case "/privasi": return <Legal doc="privasi" />;
    case "/syarat": return <Legal doc="syarat" />;
    case "/refund": return <Legal doc="refund" />;
    default: return <NotFound />;
  }
}

export default function App() {
  const { path } = useRoute();
  const [buy, setBuy] = useState(null);
  const open = useCallback((id) => setBuy(id || "pilih"), []); // tanpa pilihan: tanya EduRun atau konser
  const close = useCallback(() => setBuy(null), []);

  useEffect(() => {
    document.title = (JUDUL[path] && path !== "/" ? JUDUL[path] + " | " : "") + (path === "/" ? JUDUL["/"] : "Student Fest 2027");
  }, [path]);

  // Dashboard panitia berdiri sendiri: tanpa header publik, tombol WhatsApp, dan pertanyaan pembuka
  if (path === "/admin") return <PrefProvider><Admin /></PrefProvider>;
  if (path === "/penjual") return <PrefProvider><Penjual /></PrefProvider>;

  return (
    <PrefProvider>
      <AuthProvider>
        <CheckoutProvider value={open}>
          <Header path={path} />
          <main id="isi" tabIndex={-1}>
            <Page path={path} />
          </main>
          <Footer />
          <TombolWa />
          <CookieNote />
          {buy && <Checkout pilih={buy} onClose={close} />}
          <Sambutan />
        </CheckoutProvider>
      </AuthProvider>
    </PrefProvider>
  );
}
