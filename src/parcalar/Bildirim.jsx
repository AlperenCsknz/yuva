import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TriangleAlert, Info } from 'lucide-react';

let duyur = () => {};
export const bildir = (b) => duyur({ ...b, no: Math.random() });

const yay = { type: 'spring', stiffness: 420, damping: 32 };

/** Halka kapanır, tik çizilir. Ses, tikin çizildiği ana denk gelir. */
export const OnayIsareti = ({ boy = 26 }) => (
  <svg width={boy} height={boy} viewBox="0 0 26 26" fill="none" aria-hidden="true">
    <motion.circle cx="13" cy="13" r="11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" transform="rotate(-90 13 13)"
      initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.34, ease: [0.5, 0, 0.2, 1] }} />
    <motion.path d="m8 13.4 3.5 3.5L18.2 10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
      initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 0.24, duration: 0.24, ease: 'easeOut', opacity: { delay: 0.24, duration: 0.01 } }} />
  </svg>
);

export function Bildirimler() {
  const [b, setB] = useState(null);
  const kutu = useRef();
  useEffect(() => {
    duyur = (yeni) => {
      setB(yeni);
      // Açık pencerelerin üstünde görünmesi için en üst katmana yeniden alınır.
      const k = kutu.current;
      if (k?.showPopover) { if (k.matches(':popover-open')) k.hidePopover(); k.showPopover(); }
    };
    return () => { duyur = () => {}; };
  }, []);
  useEffect(() => { if (b) { const z = setTimeout(() => setB(null), b.eylem ? 4500 : 3200); return () => clearTimeout(z); } }, [b]);
  return (
    <div ref={kutu} popover="manual" className="bildirim-alani" role="status">
      <AnimatePresence mode="popLayout">
        {b && (
          <motion.div key={b.no} className={`bildirim ${b.tur ?? 'bilgi'}`} initial={{ y: -36, scale: 0.86, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -24, scale: 0.92, opacity: 0, transition: { duration: 0.18 } }} transition={yay}>
            <span className="bildirim-ikon">{b.tur === 'tamam' ? <OnayIsareti /> : b.tur === 'hata' ? <TriangleAlert size={20} /> : <Info size={20} />}</span>
            <span className="bildirim-metin">{b.baslik}</span>
            {b.eylem && <button onClick={() => { setB(null); b.eylem.yap(); }}>{b.eylem.ad}</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
