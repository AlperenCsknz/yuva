import { useState } from 'react';
import { ChevronLeft, ChevronRight, Coffee, Soup } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { aralik, ayAdi, ayBasi, aySonu, ekle, gunNo, haftaBasi, uzunGun } from '../lib/tarih.js';
import { IsDetayKatmani, IsSatiri } from '../parcalar/Isler.jsx';

export function Takvim() {
  const { isler, yemekler, bugun } = useVeri();
  const [kay, setKay] = useState(0);
  const [gun, setGun] = useState(bugun);
  const [detay, setDetay] = useState(null);
  const bas = ayBasi(bugun, kay), son = aySonu(bugun, kay);
  const ilk = haftaBasi(bas);
  const gunler = aralik(ilk, 42).filter((g) => g <= ekle(haftaBasi(son), 6));
  const gorunur = isler.filter((i) => i.status === 'bekliyor' || i.status === 'tamamlandi');
  const oGun = gorunur.filter((i) => i.due_date === gun).sort((a, b) => (a.period === 'gunluk') - (b.period === 'gunluk'));
  const git = (n) => { setKay(kay + n); setGun(kay + n === 0 ? bugun : ayBasi(bugun, kay + n)); };
  return (
    <>
      <header className="sayfa-bas"><h1>Takvim</h1></header>
      <div className="takvim-duzen">
        <section>
          <div className="gezgin"><button type="button" className="ikon-dugme" aria-label="Önceki ay" disabled={kay === -1} onClick={() => git(-1)}><ChevronLeft size={20} /></button><h2>{ayAdi(bas)}</h2><button type="button" className="ikon-dugme" aria-label="Sonraki ay" disabled={kay === 1} onClick={() => git(1)}><ChevronRight size={20} /></button></div>
          <div className="takvim kagit">
            {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((g) => <span key={g} className="takvim-bas" aria-hidden="true">{g}</span>)}
            {gunler.map((g) => { const l = gorunur.filter((i) => i.due_date === g && i.period !== 'gunluk'); return (
              <button type="button" key={g} aria-pressed={g === gun} aria-label={`${uzunGun(g)}, ${l.length} iş`} className={`takvim-gun ${g < bas || g > son ? 'disari' : ''} ${g === bugun ? 'bugun' : ''}`} onClick={() => setGun(g)}>
                <b>{gunNo(g)}</b><span className="takvim-isler">{l.slice(0, 3).map((i) => <i key={i.id} className={`${i.period} ${i.status}`}><em>{i.title}</em></i>)}{l.length > 3 && <small>+{l.length - 3}</small>}</span>
              </button>); })}
          </div>
        </section>
        <section className="gun-paneli">
          <h2>{uzunGun(gun)}</h2>
          {[['kahvalti', Coffee, 'Kahvaltı'], ['aksam', Soup, 'Akşam']].map(([o, Ikon, ad]) => { const y = yemekler.find((x) => x.date === gun && x.meal === o); return y && <p className="gun-yemek" key={o}><Ikon size={18} /><span>{ad}</span><b>{y.title}</b></p>; })}
          {oGun.length ? <ul className="liste kagit">{oGun.map((i) => <IsSatiri key={i.id} is={i} ac={(x) => setDetay(x.id)} gunuGizle />)}</ul> : <p className="sessiz">Bu güne iş düşmüyor.</p>}
        </section>
      </div>
      <IsDetayKatmani id={detay} kapat={() => setDetay(null)} />
    </>
  );
}
