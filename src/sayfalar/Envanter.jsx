import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBasket } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { KATEGORILER, STOK_DURUM, alinacakStok, ayniUrun, ayristir, sayi } from '../lib/urun.js';
import { Bos } from '../parcalar/ui.jsx';
import { bildir } from '../parcalar/Bildirim.jsx';
import { HizliEkle, UrunForm } from './Alisveris.jsx';

const ADIM = { gr: 100, ml: 100, kg: 0.5, litre: 0.5 };
const SIK = ['10 yumurta', '1 litre süt', '500 gr peynir', '1 ekmek', '1 kg un', '1 kg pirinç', '1 kg soğan', '1 kg patates', '1 bulaşık deterjanı', '12 tuvalet kâğıdı'];

export function Envanter() {
  const { stok, alisveris, stokDegistir, guncelle, ekleSatir } = useVeri();
  const [secili, setSecili] = useState(null);
  const listede = (s) => alisveris.some((u) => !u.bought && ayniUrun(u.name, s.name));
  const listeyeEkle = async (s) => { if (await ekleSatir('shopping_items', { name: s.name, category: s.category, ...alinacakStok(s), urgent: s.status === 'tukendi' })) bildir({ baslik: `${s.name} alışveriş listesine eklendi` }); };
  function durumSec(s, status) {
    if (status === s.status) return;
    guncelle('inventory_items', s, status === 'tukendi' ? { status, quantity: 0 } : s.status === 'tukendi' ? { status, quantity: ADIM[s.unit] ?? 1 } : { status });
    if (status !== 'yeterli' && !listede(s)) bildir({ baslik: `${s.name} ${status === 'tukendi' ? 'bitti' : 'azalıyor'}`, eylem: { ad: 'Listeye ekle', yap: () => listeyeEkle({ ...s, status }) } });
  }
  return (
    <>
      <header className="sayfa-bas"><h1>Ev envanteri</h1></header>
      <HizliEkle tablo="inventory_items" etiket="Evdeki ürünü ekle" ornek="500 gr pirinç" />
      {!stok.length && <Bos baslik="Evde ne var?"><p>Dolaptakileri ekle, yemek önerileri bunlara göre gelsin.</p>
        <div className="oneriler orta">{SIK.map((u) => <button type="button" key={u} className="hap" onClick={() => ekleSatir('inventory_items', ayristir(u))}><Plus size={15} />{ayristir(u).name}</button>)}</div></Bos>}
      {Object.entries(KATEGORILER).map(([k, ad]) => { const l = stok.filter((s) => s.category === k); return l.length > 0 && (
        <section className="grup" key={k}><h2>{ad}</h2><ul className="liste kagit">{l.map((s) => (
          <motion.li layout="position" key={s.id} className={`satir stok ${s.status}`}>
            <button type="button" className="satir-govde" onClick={() => setSecili(s)}><span className="satir-ad">{s.name}</span></button>
            <div className="sayac" role="group" aria-label={`${s.name} miktarı`}>
              <button type="button" aria-label="Azalt" disabled={Number(s.quantity) <= 0} onClick={() => stokDegistir(s, -(ADIM[s.unit] ?? 1))}><Minus size={17} /></button>
              <output><motion.span key={s.quantity} style={{ display: 'inline-block' }} initial={{ y: -9, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.22 }}>{sayi(s.quantity)}</motion.span> <small>{s.unit}</small></output>
              <button type="button" aria-label="Artır" onClick={() => stokDegistir(s, ADIM[s.unit] ?? 1)}><Plus size={17} /></button>
            </div>
            <select className={`durum ${s.status}`} aria-label={`${s.name} durumu`} value={s.status} onChange={(e) => durumSec(s, e.target.value)}>{Object.entries(STOK_DURUM).map(([d, a]) => <option key={d} value={d}>{a}</option>)}</select>
            {s.status !== 'yeterli' && (listede(s) ? <span className="satir-alt listede">Listede</span> : <button type="button" className="ikon-dugme" title="Listeye ekle" aria-label={`${s.name} ürününü listeye ekle`} onClick={() => listeyeEkle(s)}><ShoppingBasket size={19} /></button>)}
          </motion.li>))}</ul></section>); })}
      <AnimatePresence>{secili && <UrunForm key={secili.id} tablo="inventory_items" urun={secili} kapat={() => setSecili(null)} />}</AnimatePresence>
    </>
  );
}
