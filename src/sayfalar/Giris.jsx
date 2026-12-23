import { useState } from 'react';
import { motion } from 'motion/react';
import { eveKatil, girisYap, kullaniciOlustur, sb } from '../lib/supabase.js';
import { Share } from 'lucide-react';
import { Logo } from '../parcalar/Logo.jsx';
import { Alan } from '../parcalar/ui.jsx';

export const RENKLER = [['#409B46', 'Yeşil'], ['#73A6AD', 'Petrol'], ['#6E997C', 'Adaçayı'], ['#343B3A', 'Kömür'], ['#B7CCBE', 'Açık adaçayı']];
export const RenkSecimi = ({ deger, sec }) => (
  <div className="alan"><span className="alan-etiket">Rengin</span><div className="renkler" role="group" aria-label="Rengin">
    {RENKLER.map(([r, ad]) => <button type="button" key={r} aria-label={ad} aria-pressed={r === deger} style={{ '--renk': r }} onClick={() => sec(r)} />)}</div></div>
);

// iPhone'da ana ekran uygulaması Safari'den ayrı hafıza kullanır; önce eklenmezse giriş ikinci kez istenir.
const iphoneSafari = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
const kodTemizle = (k) => k.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const linkteki = () => kodTemizle(new URLSearchParams(location.hash.slice(1)).get('kod') ?? '');
const adres = (ad) => ad.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, (h) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[h]).normalize('NFD').replace(/[^a-z0-9._]/g, '').slice(0, 20);
const KodAlani = ({ deger, yaz, hata }) => <Alan etiket="Ev kodu" ipucu="Ev sahibinin gönderdiği 8 haneli kod." hata={hata}><input className="kod-giris" value={deger} autoCapitalize="characters" autoComplete="off" spellCheck="false" onChange={(e) => yaz(kodTemizle(e.target.value))} /></Alan>;

function Kapi({ children }) {
  return (
    <main className="giris">
      <section className="giris-ev" aria-hidden="true">
        <svg viewBox="0 0 420 440">
          <path d="M40 206 196 66a21 21 0 0 1 28 0l156 140v234H40z" fill="#B7CCBE" /><rect x="296" y="82" width="34" height="78" fill="#B7CCBE" />
          {[0, 1, 2].flatMap((x) => [0, 1].map((y) => <motion.rect key={`${x}${y}`} x={84 + x * 92} y={196 + y * 82} width="68" height="58" rx="7" initial={{ fill: '#343B3A' }} animate={{ fill: ['#FFFFFF', '#409B46', '#FFFFFF', '#73A6AD', '#409B46', '#FFFFFF'][x * 2 + y] }} transition={{ delay: 0.5 + ((x * 2 + y * 3) % 6) * 0.22, duration: 0.4 }} />))}
          <path d="M176 440v-52a34 34 0 0 1 68 0v52z" fill="#409B46" /><circle cx="230" cy="412" r="4" fill="#FFFFFF" />
        </svg>
      </section>
      <section className="giris-form"><div className="marka"><Logo boy={44} /><span>Yuva</span></div>{children}</section>
    </main>
  );
}

export function Giris({ bitti, basla }) {
  const [mod, setMod] = useState('yeni');
  const [f, setF] = useState(() => ({ ad: '', kullanici: '', sifre: '', renk: RENKLER[Math.floor(Math.random() * RENKLER.length)][0], kod: linkteki() }));
  const [elle, setElle] = useState(false);
  const [hata, setHata] = useState({});
  const [bekle, setBekle] = useState(false);
  const yeni = mod === 'yeni';
  const yaz = (d) => { setF((o) => ({ ...o, ...d })); setHata({}); };
  async function gonder(e) {
    e.preventDefault();
    const h = {
      ...(yeni && !f.ad.trim() && { ad: 'Evdekiler seni hangi adla görsün?' }),
      ...(!/^[a-z0-9._]{3,20}$/.test(f.kullanici) && { kullanici: 'En az 3 karakter: küçük harf, rakam, nokta, alt çizgi.' }),
      ...(f.sifre.length < 6 && { sifre: 'Şifre en az 6 karakter olmalı.' }),
      ...(yeni && f.kod.length !== 8 && { kod: 'Ev kodu 8 haneli olmalı.' }),
    };
    if (Object.keys(h).length) return setHata(h);
    setBekle(true); basla();
    try {
      if (yeni) await kullaniciOlustur({ ...f, ad: f.ad.trim() });
      await girisYap(f.kullanici, f.sifre);
      if (yeni) await eveKatil(f.kod);
      history.replaceState(null, '', location.pathname);
      bitti();
    } catch (x) {
      setHata({ genel: x.message }); setBekle(false);
      bitti(); // oturum açıldıysa ama eve girilemediyse kod ekranına geçer, açılmadıysa burada kalır
    }
  }
  return (
    <Kapi>
      <h1>{yeni ? 'Kullanıcını oluştur, eve katıl' : 'Tekrar hoş geldin'}</h1>
      <p className="sessiz">{yeni ? 'Bunu bu cihazda yalnızca bir kez yaparsın.' : 'Başka cihazda oluşturduğun kullanıcıyla devam et.'}</p>
      {iphoneSafari && <p className="kur-ipucu"><Share size={22} />Önce paylaş menüsünden "Ana Ekrana Ekle"yi seç, Yuva'yı oradan aç. Böylece bir kez giriş yapman yeter.{f.kod && ` Ev kodun: ${f.kod}`}</p>}
      <form className="form" onSubmit={gonder} noValidate>
        {yeni && <Alan etiket="Adın" hata={hata.ad}><input value={f.ad} maxLength="40" autoComplete="given-name" onChange={(e) => yaz({ ad: e.target.value, ...(!elle && { kullanici: adres(e.target.value) }) })} /></Alan>}
        <Alan etiket="Kullanıcı adı" ipucu={yeni ? 'Başka cihazdan girerken lazım olur.' : undefined} hata={hata.kullanici}><input value={f.kullanici} maxLength="20" autoCapitalize="none" spellCheck="false" autoComplete="username" onChange={(e) => { setElle(true); yaz({ kullanici: adres(e.target.value) }); }} /></Alan>
        <Alan etiket="Şifre" hata={hata.sifre}><input type="password" value={f.sifre} maxLength="72" autoComplete={yeni ? 'new-password' : 'current-password'} onChange={(e) => yaz({ sifre: e.target.value })} /></Alan>
        {yeni && <><RenkSecimi deger={f.renk} sec={(renk) => yaz({ renk })} /><KodAlani deger={f.kod} yaz={(kod) => yaz({ kod })} hata={hata.kod} /></>}
        {hata.genel && <p className="alan-hata" role="alert">{hata.genel}</p>}
        <button className="dugme ana buyuk" disabled={bekle}>{bekle ? 'Kapı açılıyor' : yeni ? 'Eve katıl' : 'Giriş yap'}</button>
      </form>
      <button type="button" className="dugme sade" onClick={() => { setMod(yeni ? 'giris' : 'yeni'); setHata({}); }}>{yeni ? 'Zaten kullanıcım var' : 'Yeni kullanıcı oluştur'}</button>
    </Kapi>
  );
}

/** Kullanıcısı olan ama bir eve bağlı olmayan kişi. */
export function EvsizGiris({ yenile }) {
  const [kod, setKod] = useState(linkteki());
  const [hata, setHata] = useState('');
  return (
    <Kapi>
      <h1>Hangi eve katılıyorsun?</h1>
      <form className="form" noValidate onSubmit={async (e) => { e.preventDefault(); if (kod.length !== 8) return setHata('Ev kodu 8 haneli olmalı.'); try { await eveKatil(kod); history.replaceState(null, '', location.pathname); yenile(); } catch (x) { setHata(x.message); } }}>
        <KodAlani deger={kod} yaz={(k) => { setKod(k); setHata(''); }} hata={hata} /><button className="dugme ana buyuk">Eve katıl</button>
      </form>
      <button type="button" className="dugme sade" onClick={() => sb.auth.signOut({ scope: 'local' })}>Başka kullanıcıyla gir</button>
    </Kapi>
  );
}
