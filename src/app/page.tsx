import Image from "next/image";
import Link from "next/link";
import { Brand } from "../components/ui/brand";
import { Icon } from "../components/ui/icon";

const steps = [
  { title: "Host buat tagihan", text: "Masukkan menu, harga, jumlah, serta pajak dan biaya layanan dari struk.", icon: "receipt" },
  { title: "Peserta pilih item", text: "Bagikan kode undangan. Temanmu bisa memilih pesanan sendiri atau ikut berbagi satu menu.", icon: "people" },
  { title: "Bayar sesuai bagian", text: "Lihat bagian tiap orang. Peserta menandai pembayaran dan Host mengonfirmasi.", icon: "wallet" },
] as const;

export default function Home() {
  return (
    <>
      <header className="landing-header">
        <div className="container landing-nav">
          <Brand />
          <nav aria-label="Navigasi utama"><a href="#cara-kerja">Cara kerja</a><a href="#peran">Host &amp; Peserta</a></nav>
          <div className="nav-actions">
            <Link className="text-link" href="/login">Masuk</Link>
            <Link className="button button-outline" href="/bills">Tagihan saya <Icon name="diagonal" size={16} /></Link>
          </div>
        </div>
      </header>

      <main id="konten" tabIndex={-1}>
        <section className="container hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Makan bareng.<br /><em>Bayar bagianmu.</em></h1>
            <p>Catat menu, undang teman, lalu pilih siapa yang makan apa. Pajak dan biaya layanan ikut dihitung dalam bagian tiap orang.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/bills/new">Buat tagihan <Icon name="arrow" /></Link>
              <Link className="text-link" href="/join">Punya kode undangan? <Icon name="diagonal" size={16} /></Link>
            </div>
          </div>

          <div className="hero-visual">
            <div className="food-photo">
              <Image src="/meja-patungan.webp" alt="Ayam bakar, tahu, dan teh dingin di meja makan bersama" fill preload sizes="(max-width: 760px) 94vw, (max-width: 1280px) 48vw, 620px" />
            </div>
            <div className="demo-receipt" role="group" aria-label="Contoh bagian tagihan Nadia">
              <div className="receipt-heading">
                <span className="icon-tile"><Icon name="receipt" /></span>
                <div><strong>Bagian Nadia</strong><small>Contoh pembagian</small></div>
              </div>
              <dl>
                <div><dt>Ayam bakar</dt><dd>Rp48.000</dd></div>
                <div><dt>Es teh</dt><dd>Rp18.000</dd></div>
                <div><dt>Tahu cabai garam</dt><dd>Rp12.000</dd></div>
                <div><dt>Pajak &amp; layanan</dt><dd>Rp11.700</dd></div>
                <div className="receipt-total"><dt>Total bagian</dt><dd>Rp89.700</dd></div>
              </dl>
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="steps-section" aria-labelledby="steps-title">
          <div className="container">
            <h2 className="section-title" id="steps-title">Dari struk sampai lunas.</h2>
            <ol className="steps-grid" role="list">
              {steps.map((step) => (
                <li key={step.title}>
                  <span className="icon-tile"><Icon name={step.icon} size={23} /></span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="container roles-section" id="peran" aria-labelledby="roles-title">
          <h2 className="section-title" id="roles-title">Satu tagihan, dua peran.</h2>
          <div className="roles-grid">
            <div className="role-card"><Icon name="receipt" size={26} /><h3>Host</h3><p>Susun tagihan, bagikan undangan, dan konfirmasi pembayaran peserta.</p><Link className="text-link" href="/bills/new">Buat tagihan <Icon name="arrow" size={17} /></Link></div>
            <div className="role-card"><Icon name="people" size={26} /><h3>Peserta</h3><p>Gabung dengan kode, pilih pesananmu, dan lihat nominal yang perlu dibayar.</p><Link className="text-link" href="/join">Masukkan kode <Icon name="arrow" size={17} /></Link></div>
          </div>
        </section>

        <section className="container closing-section" aria-labelledby="closing-title">
          <div className="closing-panel">
            <h2 id="closing-title">Siap bagi tagihan meja ini?</h2>
            <Link className="button button-light" href="/bills/new">Buat tagihan <Icon name="arrow" /></Link>
          </div>
        </section>
      </main>

      <footer className="container landing-footer"><Brand /><a className="text-link" href="#cara-kerja">Cara kerja</a></footer>
    </>
  );
}
