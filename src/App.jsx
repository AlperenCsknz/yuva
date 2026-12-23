import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion, useMotionValue, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import { Brush, CalendarDays, House, Menu, Package, Settings, ShoppingBasket, Soup, WifiOff, X } from 'lucide-react';
import { sb } from './lib/supabase.js';
import { VeriSaglayici, useVeri } from './lib/veri.jsx';
import surumler from '../surumler.json';
import { Bildirimler } from './parcalar/Bildirim.jsx';
import { Logo } from './parcalar/Logo.jsx';
import { Avatar, Cekmece } from './parcalar/ui.jsx';
import { AnaSayfa } from './sayfalar/AnaSayfa.jsx';
import { Temizlik } from './sayfalar/Temizlik.jsx';
import { Alisveris } from './sayfalar/Alisveris.jsx';
import { Yemek } from './sayfalar/Yemek.jsx';
import { Envanter } from './sayfalar/Envanter.jsx';
import { Takvim } from './sayfalar/Takvim.jsx';
import { Ayarlar } from './sayfalar/Ayarlar.jsx';
import { EvsizGiris, Giris } from './sayfalar/Giris.jsx';

const SAYFALAR = [
  ['ana', 'Ana sayfa', House, AnaSayfa], ['temizlik', 'Temizlik', Brush, Temizlik], ['alisveris', 'Alışveriş', ShoppingBasket, Alisveris], ['yemek', 'Yemek', Soup, Yemek],
  ['envanter', 'Envanter', Package, Envanter], ['takvim', 'Takvim', CalendarDays, Takvim], ['ayarlar', 'Ayarlar', Settings, Ayarlar],
];
// Dokununca ikon kendi işini yapar: ev zıplar, fırça süpürür, sepet sallanır, çorba kaynar.
const CANLI = {
  ana: { y: [0, -5, 0, -2, 0] }, temizlik: { rotate: [0, -24, 18, -12, 0] }, alisveris: { rotate: [0, 13, -11, 6, 0], y: [0, -2, 0, 0, 0] }, yemek: { scale: [1, 1.18, 0.95, 1.06, 1] },
  envanter: { y: [0, -4, 0, 0, 0], rotate: [0, 0, -8, 6, 0] }, takvim: { rotateX: [0, 60, -20, 8, 0] }, ayarlar: { rotate: [0, 60, 120, 130, 120] },
};
const yay = { type: 'spring', stiffness: 420, damping: 36 };
const hashtaki = () => { const h = location.hash.slice(1); return SAYFALAR.some(([k]) => k === h) ? h : 'ana'; };

const Bekleme = ({ kopuk, dene }) => (
  <main className="bekleme"><motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.6, repeat: Infinity }}><Logo boy={72} /></motion.div>
    {kopuk && <><p>Eve ulaşılamıyor. İnternet bağlantını kontrol et.</p><button className="dugme ana" onClick={dene}>Yeniden dene</button></>}</main>
);

function YeniSurum() {
  const [goster, setGoster] = useState(() => { const son = localStorage.getItem('yuva-surum'); localStorage.setItem('yuva-surum', __SURUM__); return !!son && son !== __SURUM__; });
  const s = surumler[0];
  return <AnimatePresence>{goster && <Cekmece key="s" baslik={`Yuva ${s.surum} yüklendi`} kapat={() => setGoster(false)}><ul className="yenilikler">{s.notlar.map((n) => <li key={n}>{n}</li>)}</ul><button type="button" className="dugme ana" onClick={() => setGoster(false)}>Eve dön</button></Cekmece>}</AnimatePresence>;
}

const Baglanti = ({ k, ad, Ikon, kimlik, sayfa }) => <a href={`#${k}`} aria-current={sayfa === k ? 'page' : undefined}>{sayfa === k && <motion.span layoutId={kimlik} className="nav-zemin" transition={yay} />}<motion.span className="ikon" initial={false} animate={sayfa === k ? CANLI[k] : { y: 0, rotate: 0, scale: 1, rotateX: 0 }} transition={{ duration: 0.55 }}><Ikon size={21} strokeWidth={1.75} /></motion.span><span>{ad}</span></a>;

/** Alt çubuğun inceliği: 0 açık, 1 ince. Parmağın kaydırdığı mesafeyi izler, bırakınca yakın uca yaylanır. */
function useAltCubuk(menu) {
  const hedef = useMotionValue(0);
  const incelik = useSpring(hedef, { stiffness: 210, damping: 30, mass: 0.7, restDelta: 0.001 });
  const { scrollY } = useScroll();
  const onceki = useRef(0), dur = useRef();
  useMotionValueEvent(scrollY, 'change', (ham) => {
    // iPhone'da sayfa uçlarında esner; o geri sekme kaydırma sayılmasın.
    const y = Math.min(Math.max(ham, 0), Math.max(0, document.documentElement.scrollHeight - innerHeight));
    const fark = y - onceki.current;
    onceki.current = y;
    clearTimeout(dur.current);
    if (menu) return;
    hedef.set(y < 24 ? 0 : Math.min(1, Math.max(0, hedef.get() + fark / 130)));
    dur.current = setTimeout(() => hedef.set(Math.round(hedef.get())), 140);
  });
  useEffect(() => { if (menu) { clearTimeout(dur.current); hedef.set(0); } }, [menu]);
  useEffect(() => () => clearTimeout(dur.current), []);
  return incelik;
}

function Kabuk() {
  const { ben, ev, durum, uyeler } = useVeri();
  const [sayfa, setSayfa] = useState(hashtaki);
  const [menu, setMenu] = useState(false);
  const [kopukGoster, setKopukGoster] = useState(false);
  const incelik = useAltCubuk(menu);
  const yon = useRef(1), sirasi = useRef(0);
  const sira = SAYFALAR.findIndex(([k]) => k === sayfa);
  if (sira !== sirasi.current) { yon.current = sira > sirasi.current ? 1 : -1; sirasi.current = sira; }
  const git = (k) => { location.hash = k; };
  const ilk = useRef(true);
  useEffect(() => { const f = () => { setSayfa(hashtaki()); setMenu(false); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.title = sayfa === 'ana' ? 'Yuva' : `${SAYFALAR.find(([k]) => k === sayfa)[1]} | Yuva`; ilk.current = false; }, [sayfa]);
  // Kısa kopmalar kendiliğinden düzelir; yalnızca süren kopma gösterilir.
  useEffect(() => { if (durum !== 'kopuk') return setKopukGoster(false); const z = setTimeout(() => setKopukGoster(true), 2500); return () => clearTimeout(z); }, [durum]);
  useEffect(() => { if (!menu) return; const f = (e) => e.key === 'Escape' && setMenu(false); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [menu]);
  const Sayfa = SAYFALAR.find(([k]) => k === sayfa)[3];
  const altta = SAYFALAR.slice(4).some(([k]) => k === sayfa);
  return (
    <div className="kabuk">
      <aside className="yan">
        <a className="marka" href="#ana"><Logo /><span>Yuva</span></a>
        <nav aria-label="Bölümler">{SAYFALAR.map(([k, ad, Ikon]) => <Baglanti sayfa={sayfa} key={k} k={k} ad={ad} Ikon={Ikon} kimlik="yan" />)}</nav>
        <div className="yan-alt"><span className="yan-uyeler">{uyeler.map((u) => <Avatar key={u.user_id} uye={u} boy={30} />)}</span><p>{ev.name}<small>{ben.ad} olarak buradasın</small></p></div>
      </aside>
      <main className="icerik">
        {kopukGoster && <p className="kopuk" role="status"><WifiOff size={17} />Bağlantı yok. Son bilinen hâli görüyorsun, değişiklikler kaydedilmez.</p>}
        <motion.div key={sayfa} initial={ilk.current ? false : { opacity: 0, x: 44 * yon.current }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 360, damping: 34 }}><Sayfa git={git} /></motion.div>
      </main>
      <AnimatePresence>{menu && <motion.button key="p" type="button" className="menu-perde" aria-label="Menüyü kapat" onClick={() => setMenu(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.24 }} />}</AnimatePresence>
      <motion.nav layoutRoot className="alt-cubuk" aria-label="Bölümler" style={{ '--k': incelik }}>
        <AnimatePresence initial={false}>{menu && <motion.div key="m" className="alt-menu" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 34, opacity: { duration: 0.2 } }}>
          {SAYFALAR.slice(4).map(([k, ad, Ikon]) => <Baglanti sayfa={sayfa} key={k} k={k} ad={ad} Ikon={Ikon} kimlik="menu" />)}</motion.div>}</AnimatePresence>
        <div className="alt-sira">{SAYFALAR.slice(0, 4).map(([k, ad, Ikon]) => <Baglanti sayfa={sayfa} key={k} k={k} ad={ad} Ikon={Ikon} kimlik="alt" />)}
          <button type="button" aria-expanded={menu} className={altta && !menu ? 'secili' : ''} onClick={() => setMenu(!menu)}>{altta && !menu && <motion.span layoutId="alt" className="nav-zemin" transition={yay} />}{menu ? <X size={21} /> : <Menu size={21} strokeWidth={1.75} />}<span>Menü</span></button></div>
      </motion.nav>
      <YeniSurum />
    </div>
  );
}

export function App() {
  const [oturum, setOturum] = useState(undefined);
  const katiliyor = useRef(false); // kullanıcı oluşup eve katılana kadar giriş ekranı yerinde kalır
  useEffect(() => {
    const { data } = sb.auth.onAuthStateChange((_, s) => { if (!katiliyor.current) setOturum((o) => (o?.user?.id === s?.user?.id && o !== undefined ? o : s)); });
    return () => data.subscription.unsubscribe();
  }, []);
  const tazele = () => { katiliyor.current = false; sb.auth.getSession().then(({ data }) => setOturum(data.session)); };
  return (
    <MotionConfig reducedMotion="user">
      {oturum === undefined ? <Bekleme /> : oturum
        ? <VeriSaglayici key={oturum.user.id} kisi={oturum.user.id} evsiz={(yenile) => <EvsizGiris yenile={yenile} />} yukleniyor={(kopuk, dene) => <Bekleme kopuk={kopuk} dene={dene} />}><Kabuk /></VeriSaglayici>
        : <Giris basla={() => { katiliyor.current = true; }} bitti={tazele} />}
      <Bildirimler />
    </MotionConfig>
  );
}
