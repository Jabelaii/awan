'use client';
import { useEffect, useState } from 'react';

// kecilkan teks sedikit demi sedikit sampai CV muat satu halaman A4 (min 7pt)
function fit() {
  const cv = document.querySelector('.cv');
  if (!cv) return true;
  const mm = 96 / 25.4, limit = 297 * mm + 1;
  const prev = { h: cv.style.height, o: cv.style.overflow, a: cv.style.alignItems };
  cv.style.height = 'auto'; cv.style.overflow = 'visible'; cv.style.alignItems = 'start';
  const tall = () => Math.max(...[...cv.children].map((c) => c.scrollHeight));
  let fs = 7.9;
  cv.style.setProperty('--fs', fs + 'pt');
  while (tall() > limit && fs > 7) { fs = Math.round((fs - 0.1) * 10) / 10; cv.style.setProperty('--fs', fs + 'pt'); }
  const ok = tall() <= limit;
  cv.style.height = prev.h; cv.style.overflow = prev.o; cv.style.alignItems = prev.a;
  return ok;
}

export default function PrintBar({ pdf }) {
  const [ok, setOk] = useState(true);
  useEffect(() => {
    const run = () => setOk(fit());
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(run);
    window.addEventListener('beforeprint', run);
    return () => window.removeEventListener('beforeprint', run);
  }, []);
  return (
    <>
      <div className="cv-bar">
        <a href="/">← aawan.xyz</a>
        <span>
          {pdf ? <a href={pdf}>Unduh PDF</a> : null}
          <button type="button" onClick={() => { setOk(fit()); window.print(); }}>Cetak / Simpan PDF</button>
        </span>
      </div>
      {!ok ? <p className="cv-warn">Isi CV lebih panjang dari satu halaman A4, jadi bagian bawah akan terpotong saat dicetak. Ringkas beberapa poin di dashboard.</p> : null}
    </>
  );
}
