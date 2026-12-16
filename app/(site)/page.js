import { headers } from 'next/headers';
import PreviewBar from '../../components/PreviewBar';
import { getSiteView as getSite } from '../../lib/site-view';

const ext = (url) => /^https?:\/\//.test(url || '');
const two = (n) => String(n + 1).padStart(2, '0');

function Ticker({ items }) {
  const once = items.flatMap((t, i) => [t + ' ', <i key={i}>✱</i>, ' ']);
  const row = (k) => <span key={k}>{once}{once.map((x, i) => (typeof x === 'string' ? x : <i key={'b' + i}>✱</i>))}</span>;
  return <div className="ticker" aria-hidden="true"><div className="mq">{row('a')}{row('b')}</div></div>;
}

// Data terstruktur (schema.org) supaya Google mengenali pemilik situs
function jsonLd(s) {
  const url = 'https://aawan.xyz/';
  const name = `${s.hero.firstName} ${s.hero.lastName}`.trim();
  const sameAs = (s.contact.links || []).map((l) => l.url).filter((u) => /^https:\/\//.test(u) && !/wa\.me/.test(u));
  const job = (s.experience.items || [])[0];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': url + '#website', url, name, inLanguage: 'id-ID', publisher: { '@id': url + '#awan' } },
      {
        '@type': 'Person', '@id': url + '#awan', name, alternateName: 'Awan', url,
        image: 'https://aawan.xyz/assets/media/awan.jpg',
        jobTitle: 'Shopify & WordPress Developer',
        email: 'mailto:' + s.contact.email,
        address: { '@type': 'PostalAddress', addressLocality: 'Bandung', addressRegion: 'Jawa Barat', addressCountry: 'ID' },
        ...(job ? { worksFor: { '@type': 'Organization', name: job.company } } : {}),
        alumniOf: { '@type': 'CollegeOrUniversity', name: 'Institut Teknologi Nasional Bandung' },
        knowsAbout: ['Shopify', 'Liquid', 'WordPress', 'WooCommerce', 'PHP', 'JavaScript', 'Three.js', 'WebAR'],
        sameAs,
      },
    ],
  };
}

export default async function Home() {
  const s = await getSite();
  const nonce = (await headers()).get('x-nonce') || undefined;
  // PDF diunduh langsung; halaman /cv dibuka di tab baru (bisa dicetak jadi PDF)
  const cvPdf = /\.pdf(\?|$)/i.test(s.hero.cvUrl || '');
  const cvAttr = cvPdf ? { download: '' } : { target: '_blank', rel: 'noopener' };
  const [user, domain] = String(s.contact.email).split('@');
  return (
    <>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(s)).replace(/</g, '\\u003c') }} />
      {s.__preview ? <PreviewBar path="/" /> : null}
      <section className="hero" id="top">
        <header className="bar">
          <a href="#top" className="brand">Awan®</a>
          <p className="clock">Bandung <span id="clock" suppressHydrationWarning>--:--:--</span> WIB</p>
          <nav aria-label="Menu utama">
            <a href="#proyek">Proyek</a>
            <a href="#kontak">Kontak</a>
            <a href="/playground" className="nav-pg">Playground ↗</a>
          </nav>
        </header>
        <div className="hero-meta lbl-dark">
          <p>({s.hero.year})</p>
          <p className="status"><span aria-hidden="true"></span>{s.hero.status}</p>
        </div>
        <h1 aria-label={`${s.hero.firstName} ${s.hero.lastName}`}>{s.hero.firstName}<br />{s.hero.lastName}</h1>
        <div className="hero-foot">
          <p className="tagline">{s.hero.tagline}</p>
          <div className="hero-cta">
            <a href="#proyek" className="cta cta-fill">Lihat proyek <span aria-hidden="true">↓</span></a>
            <a href={s.hero.cvUrl} className="cta" {...cvAttr}>Unduh CV <span aria-hidden="true">↓</span></a>
          </div>
        </div>
      </section>

      <Ticker items={s.hero.ticker} />

      <main>
        <section className="sec" id="tentang">
          <div className="sec-head"><h2>Tentang</h2><p className="lbl">(001) — {s.about.label}</p></div>
          <div className="about">
            <figure>
              <img src={s.about.photo} alt={s.about.photoAlt} width="640" height="640" />
              <figcaption className="lbl">{s.about.caption}</figcaption>
            </figure>
            <p className="about-text">{s.about.text}</p>
            <div className="skills">
              {s.about.skills.map((k, i) => <div key={i}><p className="lbl">{k.label}</p><p>{k.items}</p></div>)}
            </div>
          </div>
        </section>

        <section className="sec" id="pengalaman">
          <div className="sec-head"><h2>Pengalaman</h2><p className="lbl">(002) — {s.experience.label}</p></div>
          <div className="jobs">
            {s.experience.items.map((j, i) => (
              <div className="job" key={i}><span className="job-t">{j.role} <em>{j.company}</em></span><span className="lbl">{j.period}</span></div>
            ))}
          </div>
        </section>

        <section className="sec" id="proyek">
          <div className="sec-head"><h2>Proyek</h2><p className="lbl">(003) — {s.projects.label}</p></div>
          {s.projects.items.map((p, i) => (
            <article className={i % 2 ? 'work flip' : 'work'} key={i}>
              <div className="work-txt">
                <p className="num" aria-hidden="true">{two(i)}</p>
                <p className="lbl">{p.tags}</p>
                <h3>{p.title}</h3>
                <p className="desc">{p.desc}</p>
                {p.url ? <a className="go" href={p.url} {...(ext(p.url) ? { target: '_blank', rel: 'noopener' } : {})}>{p.linkText}</a> : null}
              </div>
              {p.video
                ? <video className="work-media" src={p.video} poster={p.poster || undefined} autoPlay muted loop playsInline preload="metadata" aria-label={p.alt} />
                : p.poster ? <img className="work-media" src={p.poster} alt={p.alt} /> : null}
            </article>
          ))}
          {s.brands.items.length ? (
            <div className="brands">
              <p className="lbl">{s.brands.intro}</p>
              {s.brands.items.map((b, i) => (
                <a className="row" href={b.url} target="_blank" rel="noopener" key={i}><b>{b.name}</b><span className="tag">{b.tag} ↗</span><span className="note">{b.note}</span></a>
              ))}
            </div>
          ) : null}
        </section>
      </main>

      <a href="/playground" className="pg-band">
        <span className="lbl">(004) — {s.playgroundBand}</span>
        <span className="mq mq-big" aria-hidden="true"><span>Masuk Playground ↗</span><span>Masuk Playground ↗</span><span>Masuk Playground ↗</span><span>Masuk Playground ↗</span></span>
        <span className="sr">Masuk Playground</span>
      </a>

      <section className="contact" id="kontak">
        <p className="lbl">(005) — {s.contact.label}</p>
        <a className="mail" href={`mailto:${s.contact.email}`}>{user}<em>@</em><br className="m-br" />{domain}</a>
        <div className="contact-links">
          <button type="button" id="copy" className="cta cta-fill">Salin email</button>
          {s.contact.links.map((l, i) => <a key={i} href={l.url} target="_blank" rel="noopener">{l.label}</a>)}
          <a href={s.hero.cvUrl} {...cvAttr}>{cvPdf ? 'CV (PDF) ↓' : 'CV ↗'}</a>
        </div>
      </section>

      <footer className="foot lbl"><p>© 2026 Triawan Bigwanto</p><p>{s.footer.coords}</p></footer>
    </>
  );
}
