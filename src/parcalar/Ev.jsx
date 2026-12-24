import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import '../ev.css';
import cati from '../resim/cati.webp';
import saksi from '../resim/saksi.webp';
import cali from '../resim/cali.webp';
import cim from '../resim/cim.webp';
import dal from '../resim/dal.webp';
import agac1 from '../resim/agac1.webp';
import agac2 from '../resim/agac2.webp';
import { saat } from '../lib/tarih.js';
import { useVeri } from '../lib/veri.jsx';
import { Yuzde } from './ui.jsx';

const vakit = () => { const s = saat(); return s >= 8 && s < 16 ? 'gunduz' : s >= 16 && s < 20 ? 'aksam' : 'gece'; };
const KOZLER = Array.from({ length: 22 }, (_, i) => ({ sol: 8 + ((i * 41) % 86), gec: ((i * 7) % 11) / 8, yan: ((i * 29) % 50) - 25 }));
const EGRI = [0.16, 1, 0.3, 1];
const Resim = ({ salla, ...o }) => <motion.img alt="" aria-hidden="true" draggable="false" {...o} animate={{ rotate: [-salla, salla, -salla] }} transition={{ duration: 7 + salla * 2, repeat: Infinity, ease: 'easeInOut' }} />;
const Citalar = () => <svg viewBox="0 0 90 60" preserveAspectRatio="none" aria-hidden="true"><path className="cita" d="M30 0V60M60 0V60M0 22H90" fill="none" /></svg>;
const Bulut = () => <svg className="bulut" viewBox="0 0 200 60" aria-hidden="true"><path d="M4 54c18-10 34-4 44-12 4-14 22-14 28-6 8-20 34-22 42-4 10-8 26-4 28 8 14-2 30 4 50 14z" /></svg>;

function Ates({ yaniyor }) {
  return (
    <svg className="ates" viewBox="0 0 64 52" aria-hidden="true">
      {yaniyor && [['M32 4c10 12 15 18 12 28H20C17 22 27 18 32 4z', '#f08a2c', 0], ['M31 14c7 8 9 12 7 18H25c-3-7 4-10 6-18z', '#ffc648', 0.2], ['M32 22c3 4 4 6 3 10h-6c-1-4 2-6 3-10z', '#fff0b8', 0.1]].map(([d, r, g]) => (
        <motion.path key={r} d={d} fill={r} style={{ originX: '50%', originY: '100%' }} initial={{ scaleY: 0 }} animate={{ scaleY: [0.86, 1.12, 0.94, 1.08, 0.86], scaleX: [1, 0.94, 1.05, 0.97, 1] }} transition={{ duration: 0.95, delay: g, repeat: Infinity }} />))}
      <path d="M4 31h56c-2 13-12 19-28 19S6 44 4 31z" fill="#2b2f38" /><rect x="2" y="29" width="60" height="5" rx="2.5" fill="#454b57" />
    </svg>
  );
}

/** Tek pencere: bir iş. */
function Pencere({ is: i, sira: n, kur }) {
  const { isDegistir, uye, bugun } = useVeri();
  const yandi = i.status === 'tamamlandi', yapan = uye(i.completed_by), gecikti = !yandi && i.due_date < bugun;
  return (
    <motion.li key={i.id} initial={kur && { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 24, delay: 0.5 + n * 0.055 }}>
      <motion.button type="button" className="pencere" aria-pressed={yandi} whileTap={{ scale: 0.95 }} onClick={() => isDegistir(i)}>
        <span className="cam">
          <AnimatePresence initial={false}>
            {yandi && <motion.span key="isik" className="isik" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0.45, 1] }} exit={{ opacity: 0 }} transition={{ duration: 0.55, times: [0, 0.25, 0.4, 1] }}><i className="perde" /><i className="perde" /></motion.span>}
            {yandi && yapan && <motion.span key="kisi" className="penceredeki" style={{ '--renk': yapan.renk }} initial={{ y: 44 }} animate={{ y: 0 }} exit={{ y: 44 }} transition={{ type: 'spring', stiffness: 240, damping: 20, delay: 0.3 }} />}
          </AnimatePresence>
          <Citalar />
        </span>
        <span className="denizlik" />
        <span className="pencere-ad">{i.title}</span>
        <span className={gecikti ? 'pencere-alt gecikti' : 'pencere-alt'}>{yandi ? (yapan?.ad ?? 'Tamam') : gecikti ? 'Gecikti' : uye(i.assigned_to)?.ad ?? ''}</span>
      </motion.button>
    </motion.li>
  );
}

let kuruldu = false; // ev, uygulama her açılışta bir kez kurulur; sayfalar arasında gezerken tekrarlanmaz

/** Bugünün işleri evin pencereleridir. İş bitince içeride ışık yanar, yapan kişi pencerede görünür. Hepsi bitince kapı açılır, ateş yanar. */
export function Ev({ isler, yuzde }) {
  const { ev } = useVeri();
  // Her katta üç pencere. Artan bir iki iş zemin katta kapının iki yanına yerleşir.
  const tam = isler.length - (isler.length % 3), zemin = isler.slice(tam);
  const bitti = isler.length > 0 && isler.every((i) => i.status === 'tamamlandi');
  const [kur] = useState(!kuruldu);
  const onceki = useRef(bitti), [kutla, setKutla] = useState(false);
  useEffect(() => { kuruldu = true; }, []);
  useEffect(() => { if (bitti && !onceki.current) setKutla(true); onceki.current = bitti; }, [bitti]);
  useEffect(() => { if (kutla) { const z = setTimeout(() => setKutla(false), 4200); return () => clearTimeout(z); } }, [kutla]);
  return (
    <section className={`sahne ${vakit()} ${bitti ? 'bitti' : ''}`} aria-label="Bugünün işleri">
      <span className="yildizlar" aria-hidden="true" />
      <motion.span className="gunes" aria-hidden="true" initial={kur && { y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3, duration: 1.1, ease: EGRI }} />
      <Bulut /><Bulut />
      <svg className="tepeler" viewBox="0 0 400 170" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 60 24l44 26 50-34 70 48 56-28 60 32 60-20v122H0z" /></svg>
      <Resim className="agac sol" src={agac1} salla={0.7} /><Resim className="agac sag" src={agac2} salla={0.6} />
      <Resim className="dal" src={dal} salla={1.6} />
      <div className="ev">
        <motion.div className="cati" initial={kur && { y: -46, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 18, delay: 0.34 }}>
          <span className="duman" aria-hidden="true">{bitti && [0, 1, 2, 3].map((n) => (
            <motion.i key={n} initial={{ y: 0, scale: 0.4, opacity: 0 }} animate={{ y: -74, x: [0, 9, -3, 14], scale: 2, opacity: [0, 0.75, 0] }} transition={{ duration: 4, delay: n, repeat: Infinity }} />))}</span>
          <img src={cati} alt="" />
          <p className={`cati-pencere ${yuzde >= 50 ? 'aydin' : ''}`} style={{ '--dolu': (yuzde ?? 0) / 100 }}><span className="isik" /><Citalar />{yuzde == null ? <b className="yazi">Boş gün</b> : <b><Yuzde deger={yuzde} /></b>}</p>
          <img className="saksi" src={saksi} alt="" />
        </motion.div>
        <motion.div className="cephe" initial={kur && { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.5, ease: EGRI }}>
          {isler.length === 0 && <p className="cephe-bos">Bugün için planlanmış iş yok.</p>}
          <ul className="pencereler">
            {isler.slice(0, tam).map((i, n) => <Pencere key={i.id} is={i} sira={n} kur={kur} />)}
            <li className="sacak" aria-hidden="true" />
            {zemin[0] ? <Pencere key={zemin[0].id} is={zemin[0]} sira={tam} kur={kur} /> : <li aria-hidden="true" />}
            <li className="giris-kati" aria-hidden="true">
              <span className="tabela">{ev.name}</span>
              <span className="fener" />
              <span className="kapi-kasa"><motion.span className="kapi" initial={false} animate={{ rotateY: bitti ? -66 : 0 }} transition={{ type: 'spring', stiffness: 80, damping: 14 }}><i /></motion.span></span>
              <span className="fener" />
            </li>
            {zemin[1] && <Pencere key={zemin[1].id} is={zemin[1]} sira={tam + 1} kur={kur} />}
          </ul>
          <div className="basamak" /><div className="basamak" />
        </motion.div>
      </div>
      <div className="bahce" aria-hidden="true"><img className="cim" src={cim} alt="" /></div>
      <img className="cali sol" src={cali} alt="" /><img className="cali sag" src={cali} alt="" />
      <Ates yaniyor={bitti} />
      {kutla && <div className="kutlama" aria-hidden="true">{KOZLER.map((k, i) => <motion.i key={i} style={{ left: `${k.sol}%` }} initial={{ y: 0, opacity: 0 }} animate={{ y: -430, x: [0, k.yan, -k.yan], opacity: [0, 1, 1, 0] }} transition={{ duration: 3, delay: k.gec, ease: 'easeOut' }} />)}</div>}
    </section>
  );
}
