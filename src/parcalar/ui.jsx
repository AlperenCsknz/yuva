import { useEffect, useId, useRef, useState } from 'react';
import { animate, motion, useDragControls, useMotionValue, useTransform } from 'motion/react';
import { Check, X, Minus, Plus } from 'lucide-react';

const PALET = ['#409B46', '#73A6AD', '#B7CCBE', '#6E997C'];

/** Kapalıdan açığa geçince bir kez saçılan küçük noktalar. */
function Kivilcim({ acik }) {
  const once = useRef(acik), [no, setNo] = useState(0);
  useEffect(() => { if (acik && !once.current) setNo((n) => n + 1); once.current = acik; }, [acik]);
  return no > 0 && Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + 0.3; return (
    <motion.i key={`${no}-${i}`} className="kivilcim" style={{ background: PALET[i % 4] }} initial={{ x: 0, y: 0, scale: 0 }}
      animate={{ x: Math.cos(a) * 25, y: Math.sin(a) * 25, scale: [0, 1.2, 0] }} transition={{ duration: 0.55, delay: 0.2, ease: [0.16, 1, 0.3, 1] }} />); });
}

/** Değeri sayarak değişen yüzde. */
export function Yuzde({ deger }) {
  const n = useMotionValue(0), metin = useTransform(n, (x) => `%${Math.round(x)}`);
  useEffect(() => { const k = animate(n, deger, { duration: 0.8, ease: [0.16, 1, 0.3, 1] }); return () => k.stop(); }, [deger]);
  return <motion.span>{metin}</motion.span>;
}

const dokunmatik = matchMedia('(pointer: coarse)').matches;
/** Telefonda sağa kaydırınca işi bitiren satır. Dokunma düğmesi her zaman yanında durur. */
export function KayanSatir({ sinif = '', tamam, kaydir, children, ...li }) {
  const x = useMotionValue(0);
  const gorunur = useTransform(x, [0, 24], [0, 1]), buyu = useTransform(x, [20, 84], [0.5, 1.15]);
  return (
    <motion.li layout="position" className="satir-kap" transition={{ type: 'spring', stiffness: 420, damping: 38 }} {...li}>
      <motion.span className="kaydir-zemin" aria-hidden="true" style={{ opacity: gorunur }}><motion.span style={{ scale: buyu }}><Check size={22} strokeWidth={2.6} /></motion.span>{tamam ? 'Geri al' : 'Tamamla'}</motion.span>
      <motion.div className={`satir ${sinif}`} style={{ x }} drag={dokunmatik ? 'x' : false} dragDirectionLock dragSnapToOrigin dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 0.6 }}
        dragTransition={{ bounceStiffness: 500, bounceDamping: 34 }} onDragEnd={() => { if (x.get() > 72) kaydir(); }}>{children}</motion.div>
    </motion.li>
  );
}

export function Tik({ acik, onClick, ad }) {
  return (
    <button type="button" className="tik" aria-pressed={acik} aria-label={acik ? `${ad}, geri al` : `${ad}, tamamla`} onClick={onClick}>
      <Kivilcim acik={acik} />
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
        <circle cx="14" cy="14" r="12" className="tik-zemin" />
        <motion.circle cx="14" cy="14" r="12" className="tik-dolgu" initial={false} animate={{ scale: acik ? 1 : 0, opacity: acik ? 1 : 0 }}
          transition={acik ? { type: 'spring', stiffness: 380, damping: 20, delay: 0.12 } : { duration: 0.16 }} />
        <motion.circle cx="14" cy="14" r="12" className="tik-halka" transform="rotate(-90 14 14)" initial={false} animate={{ pathLength: acik ? 1 : 0, opacity: acik ? 1 : 0 }} transition={{ duration: 0.28 }} />
        <motion.path d="m8.8 14.4 3.7 3.7 6.9-7.2" className="tik-isaret" initial={false} animate={{ pathLength: acik ? 1 : 0, opacity: acik ? 1 : 0 }}
          transition={{ delay: acik ? 0.22 : 0, duration: 0.22, opacity: { delay: acik ? 0.22 : 0, duration: 0.01 } }} />
      </svg>
    </button>
  );
}

// Açık renkte lacivert, koyu renkte krem yazı.
const parlak = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 150; };
export const Avatar = ({ uye, boy = 24 }) => uye ? (
  <span className="avatar" title={uye.ad} style={{ width: boy, height: boy, fontSize: boy * 0.46, background: uye.renk, color: parlak(uye.renk) ? '#343B3A' : '#FFFFFF' }}>
    {uye.ad.charAt(0).toLocaleUpperCase('tr')}
  </span>
) : null;

/** Mobilde alttan, masaüstünde sağdan açılan yüzey. Odak hapsi ve Esc tarayıcının <dialog> öğesinden gelir. */
export function Cekmece({ baslik, kapat, children }) {
  const d = useRef(), kimlik = useId(), surukle = useDragControls();
  const [genis] = useState(() => matchMedia('(min-width: 900px)').matches);
  useEffect(() => { const k = d.current; k.showModal(); return () => k.close(); }, []);
  const dis = genis ? { x: '102%' } : { y: '102%' };
  return (
    <motion.dialog ref={d} className="cekmece" aria-labelledby={kimlik} onCancel={(e) => { e.preventDefault(); kapat(); }}
      onPointerDown={(e) => { if (e.target === d.current) kapat(); }}
      initial={{ backgroundColor: 'rgba(38,44,43,0)' }} animate={{ backgroundColor: 'rgba(38,44,43,.5)' }} exit={{ backgroundColor: 'rgba(38,44,43,0)' }} transition={{ duration: 0.22 }}>
      <motion.div className="cekmece-ic" initial={dis} animate={{ x: 0, y: 0 }} exit={{ ...dis, transition: { duration: 0.2, ease: [0.5, 0, 0.9, 0.5] } }}
        transition={{ type: 'spring', stiffness: 340, damping: 36 }}
        drag={genis ? false : 'y'} dragControls={surukle} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
        onDragEnd={(_, b) => { if (b.offset.y > 110 || b.velocity.y > 600) kapat(); }}>
        <span className="tutamak" aria-hidden="true" />
        <header onPointerDown={(e) => surukle.start(e)}><h2 id={kimlik}>{baslik}</h2><button type="button" className="ikon-dugme" aria-label="Kapat" onClick={kapat}><X size={20} /></button></header>
        <div className="cekmece-govde">{children}</div>
      </motion.div>
    </motion.dialog>
  );
}

export function Alan({ etiket, ipucu, hata, children }) {
  return <label className="alan"><span className="alan-etiket">{etiket}</span>{children}
    {hata ? <span className="alan-hata" role="alert">{hata}</span> : ipucu && <span className="alan-ipucu">{ipucu}</span>}</label>;
}

/** Kayan göstergeli seçim. */
export function Secim({ etiket, deger, sec, secenekler, sekme }) {
  const kimlik = useId();
  return (
    <div className={sekme ? 'secim sekme' : 'secim'} role="group" aria-label={etiket}>
      {secenekler.map(([d, ad, ek]) => (
        <button type="button" key={d} aria-pressed={d === deger} onClick={() => sec(d)}>
          {d === deger && <motion.span layoutId={kimlik} className="secim-zemin" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
          <span>{ad}</span>{ek != null && <small>{ek}</small>}
        </button>
      ))}
    </div>
  );
}

export function Sayac({ etiket, deger, degistir, enAz = 1, enCok = 20, birim }) {
  return (
    <div className="sayac" role="group" aria-label={etiket}>
      <button type="button" aria-label="Azalt" disabled={deger <= enAz} onClick={() => degistir(deger - 1)}><Minus size={18} /></button>
      <output>{deger}{birim && <small> {birim}</small>}</output>
      <button type="button" aria-label="Artır" disabled={deger >= enCok} onClick={() => degistir(deger + 1)}><Plus size={18} /></button>
    </div>
  );
}

/** Geri alınamayan işler iki dokunuş ister; ikinci düğme neyin gideceğini söyler. */
export function OnayliDugme({ children, onay, yap }) {
  const [soruyor, sor] = useState(false);
  return <button type="button" className={soruyor ? 'dugme tehlike dolu' : 'dugme tehlike'} onBlur={() => sor(false)} onClick={() => (soruyor ? yap() : sor(true))}>{soruyor ? onay : children}</button>;
}

export const Bos = ({ baslik, children }) => <div className="bos"><p className="bos-baslik">{baslik}</p>{children}</div>;

/** Bir dönemin görevleri: her kare bir iş, yapılan yanar. */
export const Isiklar = ({ isler }) => (
  <span className="isiklar" aria-hidden="true">{isler.map((i) => <motion.i key={i.id} initial={false} animate={{ backgroundColor: i.status === 'tamamlandi' ? '#409B46' : '#C9D9CF' }} />)}</span>
);
