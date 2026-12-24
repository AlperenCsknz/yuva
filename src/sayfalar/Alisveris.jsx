import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Plus, Flame } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { yakin, bugunIso } from '../lib/tarih.js';
import { BIRIMLER, KATEGORILER, alinacakStok, ayniUrun, ayristir, cevir, miktar, sade, sayi } from '../lib/urun.js';
import { Alan, Avatar, Bos, Cekmece, KayanSatir, Secim, Tik } from '../parcalar/ui.jsx';
import { bildir } from '../parcalar/Bildirim.jsx';

export function UrunSatiri({ urun, ac, alt }) {
  const { alindiDegistir, uye, stok, stokDegistir, ekleSatir } = useVeri();
  async function degis() {
    if (!(await alindiDegistir(urun))) return;
    // Alışveriş ile stok ayrıdır; stoğa yalnızca kişi isterse eklenir.
    bildir({ tur: 'tamam', baslik: `${urun.name} alındı`, eylem: { ad: 'Stoğa ekle', yap: async () => {
      const s = stok.find((x) => sade(x.name) === sade(urun.name) && cevir(1, urun.unit, x.unit) != null);
      const ok = s ? await stokDegistir(s, cevir(Number(urun.quantity), urun.unit, s.unit))
        : await ekleSatir('inventory_items', { name: urun.name, category: urun.category, quantity: urun.quantity, unit: urun.unit });
      if (ok) bildir({ baslik: `${urun.name} stoğa eklendi` });
    } } });
  }
  return (
    <KayanSatir sinif={urun.bought ? 'tamam' : ''} tamam={urun.bought} kaydir={degis} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60, transition: { duration: 0.24, delay: 0.4 } }}>
      <Tik acik={urun.bought} ad={urun.name} onClick={degis} />
      <button type="button" className="satir-govde" onClick={() => ac(urun)}><span className="satir-ad">{urun.name}</span><span className="satir-alt">{alt}</span></button>
      {urun.urgent && !urun.bought && <span className="acil"><Flame size={14} />Acil</span>}
      <Avatar uye={uye(urun.bought ? urun.bought_by : urun.added_by)} />
    </KayanSatir>
  );
}

/** "2 litre süt" yaz, Enter'a bas. Miktar, birim ve kategori metinden çıkar. */
export function HizliEkle({ tablo, etiket, ornek }) {
  const { ekleSatir, alisveris, stok } = useVeri();
  const [m, setM] = useState('');
  async function ekle(e) {
    e.preventDefault();
    if (!m.trim()) return;
    const u = ayristir(m.slice(0, 80));
    // Kategoriyi biri elle düzelttiyse tahmin yerine o geçerlidir.
    const eski = [...stok, ...alisveris].find((x) => sade(x.name) === sade(u.name));
    if (eski) u.category = eski.category;
    const listede = (tablo === 'shopping_items' ? alisveris.filter((x) => !x.bought) : stok).some((x) => sade(x.name) === sade(u.name));
    if (listede) { bildir({ baslik: `${u.name} zaten ${tablo === 'shopping_items' ? 'listede' : 'envanterde'}, miktarını oradan değiştir` }); return; }
    setM('');
    if (!(await ekleSatir(tablo, u))) setM(m);
  }
  return (
    <form className="hizli" onSubmit={ekle}>
      <label><span className="alan-etiket">{etiket}</span><input value={m} maxLength="80" enterKeyHint="done" autoComplete="off" placeholder={ornek} onChange={(e) => setM(e.target.value)} /></label>
      <button className="dugme ana" aria-label={etiket}><Plus size={20} /><span>Ekle</span></button>
    </form>
  );
}

export function Alisveris() {
  const { alisveris, stok, uye, ekleSatir, bugun } = useVeri();
  const [sekme, setSekme] = useState('liste');
  const [secili, setSecili] = useState(null);
  const liste = alisveris.filter((u) => !u.bought).sort((a, b) => b.urgent - a.urgent || a.name.localeCompare(b.name, 'tr'));
  const alinan = alisveris.filter((u) => u.bought).sort((a, b) => b.bought_at.localeCompare(a.bought_at));
  const oneri = stok.filter((s) => s.status !== 'yeterli' && !liste.some((u) => ayniUrun(u.name, s.name)));
  const tahmini = liste.reduce((t, u) => t + Number(u.price ?? 0), 0);
  return (
    <>
      <header className="sayfa-bas"><h1>Alışveriş</h1></header>
      <HizliEkle tablo="shopping_items" etiket="Listeye ürün ekle" ornek="2 litre süt" />
      {oneri.length > 0 && <div className="oneriler"><span>Evde azalanlar</span>{oneri.slice(0, 8).map((s) => (
        <button type="button" key={s.id} className="hap" onClick={() => ekleSatir('shopping_items', { name: s.name, category: s.category, ...alinacakStok(s), urgent: s.status === 'tukendi' })}><Plus size={15} />{s.name}</button>))}</div>}
      <Secim sekme etiket="Görünüm" deger={sekme} sec={setSekme} secenekler={[['liste', 'Alınacaklar', liste.length], ['gecmis', 'Alınanlar']]} />
      {sekme === 'liste' && (liste.length ? <>
        {Object.entries(KATEGORILER).map(([k, ad]) => { const l = liste.filter((u) => u.category === k); return (
          <section className="grup" key={k} hidden={!l.length}><h2>{ad}</h2>
            <ul className="liste kagit"><AnimatePresence initial={false}>{l.map((u) => <UrunSatiri key={u.id} urun={u} ac={setSecili} alt={[miktar(u), u.note].filter(Boolean).join(', ')} />)}</AnimatePresence></ul></section>); })}
        {tahmini > 0 && <p className="sessiz">Fiyatı yazılanların toplamı yaklaşık {sayi(tahmini)} TL</p>}
      </> : <Bos baslik="Liste boş"><p>Biten bir şey olursa yukarıya yaz, herkes görsün.</p></Bos>)}
      {sekme === 'gecmis' && (alinan.length ? <ul className="liste kagit">{alinan.slice(0, 100).map((u) => <UrunSatiri key={u.id} urun={u} ac={setSecili} alt={`${miktar(u)}, ${yakin(bugunIso(new Date(u.bought_at)), bugun).toLocaleLowerCase('tr')} ${uye(u.bought_by)?.ad ?? 'eski üye'} aldı`} />)}</ul>
        : <Bos baslik="Henüz alınan ürün yok"><p>İşaretlediğin ürünler burada birikir.</p></Bos>)}
      <AnimatePresence>{secili && <UrunForm key={secili.id} tablo="shopping_items" urun={secili} kapat={() => setSecili(null)} />}</AnimatePresence>
    </>
  );
}

export function UrunForm({ tablo, urun, kapat }) {
  const { guncelle, sil } = useVeri();
  const alisverisMi = tablo === 'shopping_items';
  const [f, setF] = useState({ name: urun.name, quantity: String(urun.quantity), unit: urun.unit, category: urun.category, ...(alisverisMi && { urgent: urun.urgent, price: urun.price ?? '', note: urun.note }) });
  const [hata, setHata] = useState({});
  const yaz = (d) => { setF((o) => ({ ...o, ...d })); setHata({}); };
  async function kaydet(e) {
    e.preventDefault();
    const quantity = Number(f.quantity.replace(',', '.'));
    const h = { ...(!f.name.trim() && { name: 'Ürüne bir ad ver.' }), ...(!(alisverisMi ? quantity > 0 : quantity >= 0) && { quantity: 'Miktarı sayı olarak yaz.' }) };
    if (Object.keys(h).length) return setHata(h);
    if (await guncelle(tablo, urun, { ...f, name: f.name.trim(), quantity, ...(alisverisMi && { price: Number(f.price) >= 0 && f.price !== '' ? Number(f.price) : null }) })) kapat();
  }
  return (
    <Cekmece baslik={urun.name} kapat={kapat}>
      <form className="form" onSubmit={kaydet} noValidate>
        <Alan etiket="Ürün" hata={hata.name}><input value={f.name} maxLength="80" onChange={(e) => yaz({ name: e.target.value })} /></Alan>
        <div className="ikili">
          <Alan etiket="Miktar" hata={hata.quantity}><input inputMode="decimal" value={f.quantity} onChange={(e) => yaz({ quantity: e.target.value })} /></Alan>
          <Alan etiket="Birim"><select value={f.unit} onChange={(e) => yaz({ unit: e.target.value })}>{BIRIMLER.map((b) => <option key={b}>{b}</option>)}</select></Alan>
        </div>
        <Alan etiket="Kategori"><select value={f.category} onChange={(e) => yaz({ category: e.target.value })}>{Object.entries(KATEGORILER).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select></Alan>
        {alisverisMi && <>
          <div className="alan"><span className="alan-etiket">Aciliyet</span><Secim etiket="Aciliyet" deger={f.urgent} sec={(urgent) => yaz({ urgent })} secenekler={[[false, 'Normal'], [true, 'Acil']]} /></div>
          <Alan etiket="Yaklaşık fiyat (TL)"><input type="number" inputMode="decimal" min="0" step="any" value={f.price} onChange={(e) => yaz({ price: e.target.value })} /></Alan>
          <Alan etiket="Not"><input value={f.note} maxLength="120" onChange={(e) => yaz({ note: e.target.value })} /></Alan>
        </>}
        <button className="dugme ana">Değişiklikleri kaydet</button>
        <button type="button" className="dugme tehlike" onClick={() => { sil(tablo, urun); kapat(); }}>{alisverisMi ? 'Listeden sil' : 'Envanterden sil'}</button>
      </form>
    </Cekmece>
  );
}
