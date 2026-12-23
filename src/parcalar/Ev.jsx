import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { saat } from '../lib/tarih.js';
import { Yuzde } from './ui.jsx';
import { useVeri } from '../lib/veri.jsx';

const gokyuzu = () => { const s = saat(); return s >= 7 && s < 17 ? 'gunduz' : s >= 17 && s < 21 ? 'aksam' : 'gece'; };

const KARELER = Array.from({ length: 26 }, (_, i) => ({ sol: (i * 37 + 11) % 97, gec: ((i * 13) % 10) / 14, don: (i % 2 ? 1 : -1) * (90 + i * 9), renk: ['#FFFFFF', '#409B46', '#73A6AD', '#6E997C'][i % 4] }));
let kuruldu = false; // ev, uygulama her açılışta bir kez kurulur; sayfalar arasında gezerken tekrarlanmaz

/** Bugünün işleri evin pencereleridir. İş bitince ışık yanar, yapan kişi pencerede görünür. */
export function Ev({ isler, yuzde }) {
  const { isDegistir, uye, bugun, ev } = useVeri();
  const bitti = isler.length > 0 && isler.every((i) => i.status === 'tamamlandi');
  const [kur] = useState(!kuruldu);
  const onceki = useRef(bitti), [kutla, setKutla] = useState(false);
  useEffect(() => { kuruldu = true; }, []);
  useEffect(() => {
    if (bitti && !onceki.current) setKutla(true);
    onceki.current = bitti;
  }, [bitti]);
  useEffect(() => { if (kutla) { const z = setTimeout(() => setKutla(false), 3600); return () => clearTimeout(z); } }, [kutla]);
  return (
    <section className={`sahne ${gokyuzu()}`} aria-label="Bugünün işleri">
      <motion.span className="gok-cismi" aria-hidden="true" initial={kur && { y: 70, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35, duration: 1, ease: [0.16, 1, 0.3, 1] }} />
      {kutla && <div className="kutlama" aria-hidden="true">{KARELER.map((k, i) => <motion.i key={i} style={{ left: `${k.sol}%`, background: k.renk }} initial={{ y: 0, rotate: 0 }} animate={{ y: [0, -420, 60], rotate: k.don * 3 }} transition={{ duration: 2.6, delay: k.gec, times: [0, 0.42, 1], ease: ['easeOut', 'easeIn'] }} />)}</div>}
      <div className="ev">
        <motion.div className="cati" initial={kur && { y: -46, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 17, delay: 0.34 }}>
          <span className="baca" aria-hidden="true">{bitti && [0, 1, 2].map((n) => (
            <motion.i key={n} initial={{ y: 0, scale: 0.4, opacity: 0 }} animate={{ y: -58, x: 14, scale: 1.5, opacity: [0, 0.7, 0] }} transition={{ duration: 3.4, delay: n * 1.1, repeat: Infinity }} />))}</span>
          <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 194 4a14 14 0 0 1 12 0l194 96z" /></svg>
          <p className="cati-yuzde"><b>{yuzde == null ? 'Boş gün' : <Yuzde deger={yuzde} />}</b></p>
        </motion.div>
        <motion.div className="cephe" initial={kur && { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}>
          {isler.length === 0 && <p className="cephe-bos">Bugün için planlanmış iş yok.</p>}
          <ul className="pencereler">
            {isler.map((i, n) => {
              const yandi = i.status === 'tamamlandi', yapan = uye(i.completed_by);
              return (
                <motion.li key={i.id} initial={kur && { scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.5 + n * 0.055 }}>
                  <motion.button type="button" whileTap={{ scale: 0.94 }} className="pencere" aria-pressed={yandi} onClick={() => isDegistir(i)}>
                    <AnimatePresence initial={false}>{yandi && (
                      <motion.span key="isik" className="isik" initial={{ clipPath: 'circle(0% at 50% 100%)' }} animate={{ clipPath: 'circle(150% at 50% 100%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} />)}
                      {yandi && yapan && (
                        <motion.span key="kisi" className="penceredeki" style={{ '--renk': yapan.renk }} initial={{ y: 44 }} animate={{ y: 0 }} exit={{ y: 44 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.16 }} />)}
                    </AnimatePresence>
                    <span className="pencere-ad">{i.title}</span>
                    <span className="pencere-alt">{yandi ? (yapan?.ad ?? 'Tamam') : i.due_date < bugun ? 'Gecikti' : uye(i.assigned_to)?.ad ?? ''}</span>
                  </motion.button>
                </motion.li>
              );
            })}
          </ul>
          <div className="zemin-kat" aria-hidden="true">
            <span className="tabela">{ev.name}</span>
            <span className="kapi-bosluk"><motion.span className="kapi" initial={false} animate={{ rotateY: bitti ? -62 : 0 }} transition={{ type: 'spring', stiffness: 90, damping: 14 }}><i /></motion.span></span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
