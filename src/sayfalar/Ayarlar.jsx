import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Copy, Download, LogOut, Share2 } from 'lucide-react';
import { sb, uyeSifresiYenile } from '../lib/supabase.js';
import { anlikSil, useVeri } from '../lib/veri.jsx';
import { onaySesi, sesAcik, sesAyarla } from '../lib/ses.js';
import { kurulumBekle } from '../lib/uygulama.js';
import { kisaGun, uzunGun, bugunIso } from '../lib/tarih.js';
import surumler from '../../surumler.json';
import { Alan, Avatar, Cekmece, OnayliDugme, Secim } from '../parcalar/ui.jsx';
import { bildir } from '../parcalar/Bildirim.jsx';
import { RenkSecimi } from './Giris.jsx';

function Davet() {
  const { ev } = useVeri();
  const [d, setD] = useState();
  const oku = () => sb.from('home_invites').select('*').eq('home_id', ev.id).eq('role', 'uye').is('revoked_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1)
    .then(({ data, error }) => setD(error ? null : data[0] ?? null));
  useEffect(() => { oku(); }, []);
  async function yeniKod() {
    const { error: e1 } = await sb.from('home_invites').update({ revoked_at: new Date().toISOString() }).eq('home_id', ev.id).eq('role', 'uye').is('revoked_at', null);
    const { error: e2 } = e1 ? {} : await sb.from('home_invites').insert({ home_id: ev.id });
    await oku();
    bildir(e1 || e2 ? { tur: 'hata', baslik: 'Kod yenilenemedi, bağlantını kontrol et' } : { baslik: 'Yeni kod hazır, eskisi artık çalışmaz' });
  }
  const link = d && `${location.origin}${location.pathname}#kod=${d.code}`;
  const kopyala = () => navigator.clipboard.writeText(link).then(() => bildir({ baslik: 'Davet bağlantısı kopyalandı' }), () => bildir({ tur: 'hata', baslik: 'Kopyalanamadı, kodu elle gönder' }));
  return (
    <div className="davet">
      <span className="alan-etiket">Ev kodu</span>
      {d ? <><p className="kod">{d.code.slice(0, 4)} {d.code.slice(4)}</p><p className="sessiz">{kisaGun(bugunIso(new Date(d.expires_at)))} tarihine kadar geçerli.</p></> : <p className="sessiz">{d === undefined ? 'Kod yükleniyor' : 'Geçerli bir kod yok. Davet etmek için yeni kod üret.'}</p>}
      <div className="dugmeler">
        {d && (navigator.share ? <button type="button" className="dugme ana" onClick={() => navigator.share({ title: 'Yuva', text: `${ev.name} evine katıl`, url: link }).catch(() => {})}><Share2 size={17} />Daveti gönder</button>
          : <button type="button" className="dugme ana" onClick={kopyala}><Copy size={17} />Davet bağlantısını kopyala</button>)}
        {d ? <OnayliDugme onay="Eski kod iptal edilsin" yap={yeniKod}>Kodu yenile</OnayliDugme> : d === null && <button type="button" className="dugme ana" onClick={yeniKod}>Yeni kod üret</button>}
      </div>
    </div>
  );
}

function SifreCekmecesi({ uye, kapat }) {
  const [sifre, setSifre] = useState('');
  const [hata, setHata] = useState('');
  const [bekle, setBekle] = useState(false);
  async function kaydet(e) {
    e.preventDefault();
    if (sifre.length < 6) return setHata('Şifre en az 6 karakter olmalı.');
    setBekle(true);
    try {
      if (uye) await uyeSifresiYenile(uye.user_id, sifre);
      else { const { error } = await sb.auth.updateUser({ password: sifre }); if (error) throw new Error(error.code === 'same_password' ? 'Bu zaten şimdiki şifren.' : 'Şifre değiştirilemedi, yeniden dene.'); }
      bildir({ baslik: uye ? `${uye.ad} için yeni şifre hazır` : 'Şifren değişti' }); kapat();
    } catch (x) { setHata(x.message); setBekle(false); }
  }
  return <Cekmece baslik={uye ? `${uye.ad} için yeni şifre` : 'Şifreni değiştir'} kapat={kapat}><form className="form" onSubmit={kaydet} noValidate>
    <Alan etiket="Yeni şifre" ipucu="En az 6 karakter." hata={hata}><input type="password" autoComplete="new-password" value={sifre} onChange={(e) => { setSifre(e.target.value); setHata(''); }} /></Alan>
    <button className="dugme ana" disabled={bekle}>Şifreyi kaydet</button></form></Cekmece>;
}

export function Ayarlar() {
  const { ben, ev, uyeler, sahip, yaz } = useVeri();
  const [ad, setAd] = useState(ben.ad);
  const [evAdi, setEvAdi] = useState(ev.name);
  const [ses, setSes] = useState(sesAcik());
  const [sifre, setSifre] = useState(null);
  const [kur, setKur] = useState(null);
  useEffect(() => kurulumBekle(setKur), []);
  const kurulu = matchMedia('(display-mode: standalone)').matches;
  const profil = (d) => yaz('home_members', (l) => l.map((u) => (u.user_id === ben.user_id ? { ...u, ...(d.display_name && { ad: d.display_name }), ...(d.color && { renk: d.color }) } : u)), () => sb.from('profiles').update(d).eq('id', ben.user_id).select('id'));
  return (
    <>
      <header className="sayfa-bas"><h1>Ayarlar</h1></header>
      <div className="ayarlar">
        <section className="bolum"><h2>Sen</h2>
          <Alan etiket="Adın" ipucu={`Kullanıcı adın: ${ben.kullanici}`}><input value={ad} maxLength="40" onChange={(e) => setAd(e.target.value)} onBlur={() => { const y = ad.trim(); if (!y) setAd(ben.ad); else if (y !== ben.ad) profil({ display_name: y }); }} /></Alan>
          <RenkSecimi deger={ben.renk} sec={(color) => profil({ color })} />
          <div className="alan"><span className="alan-etiket">Tamamlama sesi</span><Secim etiket="Tamamlama sesi" deger={ses} sec={(s) => { sesAyarla(s); setSes(s); if (s) onaySesi(); }} secenekler={[[true, 'Açık'], [false, 'Kapalı']]} /></div>
          <div className="dugmeler"><button type="button" className="dugme" onClick={() => setSifre('ben')}>Şifreni değiştir</button>
            <OnayliDugme onay="Bu cihazdan çıkılsın" yap={() => { anlikSil(); sb.auth.signOut({ scope: 'local' }); }}><LogOut size={17} />Çıkış yap</OnayliDugme></div>
        </section>
        <section className="bolum"><h2>Ev</h2>
          {sahip ? <Alan etiket="Evin adı"><input value={evAdi} maxLength="60" onChange={(e) => setEvAdi(e.target.value)} onBlur={() => { const y = evAdi.trim(); if (!y) setEvAdi(ev.name); else if (y !== ev.name) yaz('homes', (l) => l.map((e) => ({ ...e, name: y })), () => sb.from('homes').update({ name: y }).eq('id', ev.id).select('id'), { cakisma: true }); }} /></Alan> : <p>{ev.name}</p>}
          <ul className="liste">{uyeler.map((u) => <li key={u.user_id} className="satir uye-satir"><Avatar uye={u} boy={34} /><span className="satir-govde"><span className="satir-ad">{u.ad}</span><span className="satir-alt">{u.role === 'sahip' ? 'Ev sahibi' : 'Ev üyesi'}</span></span>
            {sahip && u.role !== 'sahip' && <span className="dugmeler"><button type="button" className="dugme kucuk" onClick={() => setSifre(u)}>Şifre yenile</button>
              <OnayliDugme onay={`${u.ad} çıkarılsın`} yap={() => yaz('home_members', (l) => l.filter((x) => x.user_id !== u.user_id), () => sb.from('home_members').delete().eq('home_id', ev.id).eq('user_id', u.user_id).select('user_id'), { cakisma: true })}>Evden çıkar</OnayliDugme></span>}</li>)}</ul>
          {sahip ? <Davet /> : <p className="sessiz">Evin adını, davet kodunu ve üyeleri ev sahibi yönetir.</p>}
        </section>
        <section className="bolum"><h2>Uygulama</h2>
          {kurulu ? <p className="sessiz">Yuva bu cihaza kurulu.</p> : kur ? <button type="button" className="dugme ana" onClick={() => kur.prompt()}><Download size={18} />Bu cihaza ekle</button>
            : <p className="sessiz">iPhone'da Safari'nin paylaş menüsünden "Ana Ekrana Ekle", bilgisayarda Chrome ya da Edge adres çubuğundaki yükle simgesi.</p>}
          <h3>Sürüm {__SURUM__}</h3><p className="sessiz">Güncellemeler kendiliğinden gelir.</p>
          {surumler.map((s) => <div key={s.surum} className="surum"><p><b>{s.surum}</b> <time>{uzunGun(s.tarih)}</time></p><ul>{s.notlar.map((n) => <li key={n}>{n}</li>)}</ul></div>)}
        </section>
      </div>
      <AnimatePresence>{sifre && <SifreCekmecesi key="s" uye={sifre === 'ben' ? null : sifre} kapat={() => setSifre(null)} />}</AnimatePresence>
    </>
  );
}
