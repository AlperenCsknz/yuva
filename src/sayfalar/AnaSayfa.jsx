import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lightbulb } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { bugunkuIsler, donemIsleri, genelYuzde, yuzde } from '../lib/ilerleme.js';
import { once, uzunGun, yakin } from '../lib/tarih.js';
import { miktar } from '../lib/urun.js';
import { Ev } from '../parcalar/Ev.jsx';
import { IsDetayKatmani } from '../parcalar/Isler.jsx';
import { Avatar, Isiklar, Yuzde } from '../parcalar/ui.jsx';
import { UrunSatiri } from './Alisveris.jsx';
import { FikirCekmecesi, OgunCekmecesi } from './Yemek.jsx';

const EYLEM = {
  is_tamam: (b) => `${b} işini bitirdi`, is_geri: (b) => `${b} işini geri aldı`, is_ertelendi: (b) => `${b} işini erteledi`, is_iptal: (b) => `${b} işini atladı`,
  gorev_ekledi: (b) => `${b} görevini ekledi`, gorev_duzenledi: (b) => `${b} görevini düzenledi`, gorev_kaldirdi: (b) => `${b} görevini kaldırdı`,
  liste_ekledi: (b) => `Listeye ${b} ekledi`, liste_alindi: (b) => `${b} aldı`, stok_azaliyor: (b) => `${b} azalıyor dedi`, stok_tukendi: (b) => `${b} bitti dedi`,
  stok_yeterli: (b) => `${b} yeterli dedi`, yemek_plan: (b) => `Menüye ${b} yazdı`, eve_katildi: () => 'Eve katıldı',
};

export function AnaSayfa({ git }) {
  const { isler, bugun, alisveris, yemekler, hareketler, uye } = useVeri();
  const [detay, setDetay] = useState(null);
  const [ogun, setOgun] = useState(null);
  const [fikir, setFikir] = useState(null);
  const bugunku = bugunkuIsler(isler, bugun);
  const kalan = bugunku.filter((i) => i.status === 'bekliyor').length;
  const eksikler = alisveris.filter((u) => !u.bought).sort((a, b) => b.urgent - a.urgent);
  const yaklasan = isler.filter((i) => i.period !== 'gunluk' && i.status === 'bekliyor' && i.due_date > bugun).slice(0, 5);
  const genel = genelYuzde(isler, bugun);
  return (
    <div className="ana">
      <header className="sayfa-bas">
        <p className="tarih">{uzunGun(bugun)}</p>
        <h1><motion.span key={kalan} style={{ display: 'inline-block' }} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>{!bugunku.length ? 'Bugün ev dinleniyor' : kalan ? `Bugün ${kalan} iş kaldı` : 'Bütün ışıklar yandı'}</motion.span></h1>
      </header>
      <Ev isler={bugunku} yuzde={yuzde(bugunku)} />

      <section className="bolum sofra">
        <h2>Bugün sofrada</h2>
        {[['kahvalti', 'Kahvaltı', 'Kahvaltı fikrim yok'], ['aksam', 'Akşam yemeği', 'Akşam yemeği fikrim yok']].map(([o, ad, soru]) => {
          const y = yemekler.find((x) => x.date === bugun && x.meal === o);
          return (
            <div className="ogun" key={o}>
              <button type="button" className="ogun-ad" onClick={() => setOgun(o)}><small>{ad}</small><span className={y ? '' : 'bos-ad'}>{y?.title ?? 'Henüz yazılmadı'}</span></button>
              {!y && <button type="button" className="dugme fikir" onClick={() => setFikir(o)}><Lightbulb size={17} />{soru}</button>}
            </div>
          );
        })}
      </section>

      <section className="bolum">
        <div className="bolum-bas"><h2>Alınacaklar</h2><a href="#alisveris">{eksikler.length > 5 ? `${eksikler.length} ürünün hepsi` : 'Listeyi aç'}</a></div>
        {eksikler.length ? <ul className="liste"><AnimatePresence initial={false}>{eksikler.slice(0, 5).map((u) => <UrunSatiri key={u.id} urun={u} ac={() => git('alisveris')} alt={miktar(u)} />)}</AnimatePresence></ul>
          : <p className="sessiz">Evde eksik görünmüyor.</p>}
      </section>

      <section className="bolum">
        <div className="bolum-bas"><h2>Evin düzeni</h2>{genel != null && <strong className="genel"><Yuzde deger={genel} /></strong>}</div>
        {[['haftalik', 'Bu hafta'], ['aylik', 'Bu ay']].map(([d, ad]) => { const l = donemIsleri(isler, d, bugun); return (
          <div className="donem" key={d}><span>{ad}</span><Isiklar isler={l} /><b>{l.length ? `%${yuzde(l)}` : 'İş yok'}</b></div>); })}
        <h3>Yaklaşan</h3>
        {yaklasan.length ? <ul className="yaklasan">{yaklasan.map((i) => <li key={i.id}><button type="button" onClick={() => setDetay(i.id)}><span>{i.title}</span><time>{yakin(i.due_date, bugun)}</time></button></li>)}</ul>
          : <p className="sessiz">Önümüzde haftalık ya da aylık iş yok.</p>}
      </section>

      <section className="bolum">
        <h2>Son hareketler</h2>
        {hareketler.length ? <ul className="hareketler">{hareketler.slice(0, 8).map((h) => (
          <li key={h.id}><Avatar uye={uye(h.user_id) ?? { ad: '?', renk: '#C9D9CF' }} boy={28} /><p>{EYLEM[h.action]?.(h.title) ?? h.title}<small>{uye(h.user_id)?.ad ?? 'Eski üye'}, {once(h.created_at)}</small></p></li>))}</ul>
          : <p className="sessiz">Evde yapılan işler burada görünür.</p>}
      </section>

      <IsDetayKatmani id={detay} kapat={() => setDetay(null)} />
      <AnimatePresence>
        {ogun && <OgunCekmecesi key="o" gun={bugun} ogun={ogun} kapat={() => setOgun(null)} />}
        {fikir && <FikirCekmecesi key="f" ogun={fikir} gun={bugun} kapat={() => setFikir(null)} />}
      </AnimatePresence>
    </div>
  );
}
