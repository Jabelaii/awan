import { getSiteView as getSite } from '../../../lib/site-view';
import PrintBar from './PrintBar';
import PreviewBar from '../../../components/PreviewBar';

export async function generateMetadata() {
  const s = await getSite();
  const title = `CV · ${s.cv.name}`, description = `${s.cv.name}, ${s.cv.role}. Pengalaman, proyek, dan keahlian.`;
  const image = { url: 'https://aawan.xyz/assets/img/og/cv.jpg', width: 1200, height: 630, alt: `CV ${s.cv.name}` };
  return {
    title, description,
    alternates: { canonical: 'https://aawan.xyz/cv' },
    openGraph: { type: 'profile', url: 'https://aawan.xyz/cv', siteName: s.cv.name, locale: 'id_ID', title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

const list = (t) => String(t || '').split(',').map((x) => x.trim()).filter(Boolean);
const safe = (u) => (/^(https?:|mailto:|tel:|\/)/i.test(u || '') ? u : undefined);

function Side({ title, children }) {
  return <section className="cv-sb"><h2>{title}</h2>{children}</section>;
}

export default async function Cv() {
  const s = await getSite();
  const cv = s.cv;
  const pdf = /\.pdf(\?|$)/i.test(s.hero.cvUrl || '') || /media\?f=.*\.pdf/i.test(s.hero.cvUrl || '') ? s.hero.cvUrl : '';
  return (
    <>
      <PrintBar pdf={pdf} />
      {s.__preview ? <PreviewBar path="/cv" /> : null}
      <article className="cv">
        <div className="cv-main">
          <header className="cv-head">
            {cv.photo ? <img src={cv.photo} alt="" className="cv-photo" /> : null}
            <div><h1>{cv.name}</h1><p>{cv.role}</p></div>
          </header>

          <section><h2>Ringkasan</h2><p className="cv-sum">{cv.summary}</p></section>

          <section>
            <h2>Pengalaman Kerja</h2>
            {cv.experience.map((e, i) => (
              <div className="cv-job" key={i}>
                <div className="cv-row"><h3>{e.role}</h3><span className="cv-dim">{e.period}</span></div>
                <p className="cv-co"><b>{e.company}</b>{e.meta ? <span className="cv-dim"> · {e.meta}</span> : null}</p>
                <ul>{(e.bullets || []).map((b) => b.trim()).filter(Boolean).map((b, j) => <li key={j}>{b}</li>)}</ul>
              </div>
            ))}
          </section>

          {cv.projects.length ? (
            <section>
              <h2>Proyek Pilihan</h2>
              {cv.projects.map((p, i) => (
                <div className="cv-proj" key={i}>
                  <div className="cv-row"><h3>{safe(p.url) ? <a href={safe(p.url)}>{p.name}</a> : p.name}</h3><span className="cv-dim cv-sm">{p.tags}</span></div>
                  <p>{p.desc}</p>
                </div>
              ))}
            </section>
          ) : null}
        </div>

        <aside className="cv-side">
          <Side title="Kontak">
            {cv.contacts.map((c, i) => (
              <div className="cv-ct" key={i}><span className="cv-dim cv-sm">{c.label}</span>{safe(c.url) ? <a href={safe(c.url)}>{c.value}</a> : <span>{c.value}</span>}</div>
            ))}
          </Side>
          <Side title="Keahlian">
            {cv.skills.map((k, i) => <div className="cv-sk" key={i}><h3>{k.label}</h3><p>{list(k.items).join(', ')}</p></div>)}
          </Side>
          <Side title="Pendidikan">
            {cv.education.map((e, i) => <div className="cv-sk" key={i}><h3>{e.degree}</h3><p>{e.school}</p>{e.note ? <p className="cv-note">{e.note}</p> : null}</div>)}
          </Side>
          {cv.languages.filter(Boolean).length ? <Side title="Bahasa">{cv.languages.filter(Boolean).map((l, i) => <p className="cv-lang" key={i}>{l}</p>)}</Side> : null}
          {cv.otherProjects.length ? (
            <Side title="Proyek Lainnya">
              {cv.otherProjects.map((g, i) => <div className="cv-sk" key={i}><h3>{g.group}</h3>{list(g.items).map((d) => <a key={d} href={'https://' + d.replace(/^https?:\/\//, '')} className="cv-link">{d}</a>)}</div>)}
            </Side>
          ) : null}
        </aside>
      </article>
    </>
  );
}
