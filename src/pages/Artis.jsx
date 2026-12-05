import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { Link, useCheckout } from "../lib/core.jsx";
import { ARTIS, TINGKAT } from "../data/artis.js";
import { KONSER } from "../data/katalog.js";
import { NotFound } from "./Pages.jsx";

export function KartuArtis({ a }) {
  return (
    <Link to={"/artis/" + a.slug} className="artis-card">
      <img src={a.foto} alt={"Foto " + a.nama} loading="lazy" width="800" height="1000" />
      <span className="artis-tag">{TINGKAT[a.tingkat]}</span>
      <span className="artis-info"><b>{a.nama}</b><small>{a.genre}</small></span>
    </Link>
  );
}

export function DaftarArtis() {
  const buy = useCheckout();
  const daftar = ARTIS;
  return (
    <>
      <div className="page-head">
        <div className="sec">
          <h1>Bintang tamu</h1>
          <p className="lead">Musisi nasional yang mengisi konser puncak, {KONSER.tgl}, {KONSER.jam}, di Stadion Semarak. Buka tiap kartu untuk membaca profil, perjalanan karier, dan musisinya.</p>
          <div className="row">
            <button className="btn" onClick={() => buy("reguler")}><Icon name="ticket" size={18} />Beli tiket konser</button>
          </div>
        </div>
      </div>
      <div className="sec">
        <div className={"artis-grid" + (daftar.length === 1 ? " solo" : "")}>{daftar.map((a) => <KartuArtis key={a.slug} a={a} />)}</div>
      </div>
    </>
  );
}

export function DetailArtis({ slug }) {
  const buy = useCheckout();
  const a = ARTIS.find((x) => x.slug === slug);
  if (!a) return <NotFound />;
  const lain = ARTIS.filter((x) => x.slug !== a.slug).slice(0, 3);
  return (
    <>
      <div className="page-head">
        <div className="sec artis-hero">
          <img src={a.foto} alt={"Foto " + a.nama} width="800" height="1000" />
          <div>
            <Link to="/artis" className="linkish"><Icon name="back" size={18} />Semua bintang tamu</Link>
            <p className="artis-kind">{TINGKAT[a.tingkat]}, {a.asal}</p>
            <h1>{a.nama}</h1>
            <p className="lead">{a.ringkas}</p>
            <dl className="profile">
              <div><dt>Genre</dt><dd>{a.genre}</dd></div>
              <div><dt>Tampil</dt><dd>{a.tampil}</dd></div>
              <div><dt>Panggung</dt><dd>Stadion Semarak</dd></div>
            </dl>
            <div className="row">
              <button className="btn lg" onClick={() => buy("reguler")}><Icon name="ticket" size={20} />Beli tiket konser</button>
            </div>
          </div>
        </div>
      </div>

      <div className="sec artis-body">
        <section aria-labelledby="ar-d">
          <h2 id="ar-d">Tentang</h2>
          {a.deskripsi.map((p, i) => <p key={i}>{p}</p>)}
        </section>

        <section aria-labelledby="ar-s">
          <h2 id="ar-s">Perjalanan karier</h2>
          <ol className="riwayat">
            {a.sejarah.map((s, i) => <li key={i}><b>{s.tahun}</b><p>{s.isi}</p></li>)}
          </ol>
        </section>

        <section aria-labelledby="ar-m">
          <h2 id="ar-m">Musisi</h2>
          <ul className="musisi">
            {a.musisi.map((m, i) => <li key={i}><b>{m.nama}</b><span>{m.peran}</span></li>)}
          </ul>
        </section>

        <section aria-labelledby="ar-l">
          <h2 id="ar-l">Lagu yang dikenal</h2>
          <ul className="lagu">{a.lagu.map((l, i) => <li key={i}><Icon name="music" size={18} />{l}</li>)}</ul>
        </section>
      </div>

      <div className="sec">
        {lain.length > 0 && <>
          <div className="sec-row"><h2>Bintang tamu lain</h2><Link to="/artis" className="btn ghost sm">Lihat semua</Link></div>
          <div className="artis-grid">{lain.map((x) => <KartuArtis key={x.slug} a={x} />)}</div>
        </>}
      </div>
    </>
  );
}
