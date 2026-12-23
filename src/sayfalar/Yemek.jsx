import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Check, Heart, Lightbulb, Plus, ShoppingBasket, X } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { malzemeDurumu, oner } from '../lib/oneri.js';
import { BIRIMLER, alinacak, ayniUrun, kategoriTahmin, sade, sayi } from '../lib/urun.js';
import { aralik, ayBasi, aySonu, ekle, gunAdi, haftaBasi, kisaGun, uzunGun, yakin } from '../lib/tarih.js';
import { GunSerisi } from '../parcalar/Isler.jsx';
import { Alan, Bos, Cekmece, OnayliDugme, Sayac, Secim } from '../parcalar/ui.jsx';
import { bildir } from '../parcalar/Bildirim.jsx';

const OGUN = { kahvalti: 'Kahvaltı', aksam: 'Akşam yemeği' };
const ZORLUK = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };
const DURUM = { var: 'Evde var', az: 'Yetmiyor', yok: 'Yok', belirsiz: 'Var, miktarına bak' };

export function OgunCekmecesi({ gun, ogun, kapat }) {
  const { yemekler, tarifler, yemekYaz, sil, bugun } = useVeri();
  const plan = yemekler.find((y) => y.date === gun && y.meal === ogun);
  const [ad, setAd] = useState(plan?.title ?? '');
  const [hata, setHata] = useState('');
  const [acik, setAcik] = useState(null);
  const tarif = plan?.recipe_id && tarifler.find((t) => t.id === plan.recipe_id);
  const uygun = tarifler.filter((t) => t.meal === ogun && (ad === plan?.title || sade(t.name).includes(sade(ad)))).sort((a, b) => b.favorite - a.favorite);
  const yaz = async (t, id) => { if (await yemekYaz(gun, ogun, t, id)) kapat(); };
  if (acik) return <TarifCekmecesi id={acik} kapat={kapat} />;
  return (
    <Cekmece baslik={`${yakin(gun, bugun)}, ${OGUN[ogun].toLocaleLowerCase('tr')}`} kapat={kapat}>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); const t = ad.trim(); if (!t) return setHata('Yemeğin adını yaz ya da aşağıdan seç.'); yaz(t, tarifler.find((x) => x.meal === ogun && sade(x.name) === sade(t))?.id ?? null); }}>
        <Alan etiket="Yemek" hata={hata}><input value={ad} maxLength="80" onChange={(e) => { setAd(e.target.value); setHata(''); }} /></Alan>
        <button className="dugme ana">{plan ? 'Değiştir' : 'Menüye yaz'}</button>
      </form>
      {tarif && <button type="button" className="dugme" onClick={() => setAcik(tarif.id)}>Tarifi aç</button>}
      {plan && <>
        <div className="alan"><span className="alan-etiket">Başka güne kopyala</span>
          <GunSerisi etiket="Kopyalanacak gün" gunler={aralik(ekle(bugun, 0), 8).filter((g) => g !== gun)} sec={async (g) => { if (await yemekYaz(g, ogun, plan.title, plan.recipe_id)) bildir({ baslik: `${plan.title}, ${yakin(g, bugun).toLocaleLowerCase('tr')} için de yazıldı` }); }} /></div>
        <button type="button" className="dugme sade" onClick={() => { sil('meal_plans', plan); kapat(); }}>Öğünü boşalt</button>
      </>}
      <h3>Tariflerden seç</h3>
      <ul className="liste">{uygun.map((t) => <li key={t.id} className="satir"><button type="button" className="satir-govde" onClick={() => yaz(t.name, t.id)}><span className="satir-ad">{t.name}</span><span className="satir-alt">{t.prep_min + t.cook_min} dk</span></button>{t.favorite && <Heart size={16} className="kalp" fill="currentColor" />}</li>)}</ul>
      {!uygun.length && <p className="sessiz">Bu adla tarif yok, yine de menüye yazabilirsin.</p>}
    </Cekmece>
  );
}

function EksikDugmesi({ eksikler }) {
  const { alisveris, ekleSatir } = useVeri();
  const eklenecek = eksikler.filter((m) => !alisveris.some((u) => !u.bought && ayniUrun(u.name, m.name)));
  if (!eksikler.length) return null;
  if (!eklenecek.length) return <p className="tamam-notu"><Check size={17} />Eksikler alışveriş listesinde</p>;
  return <button type="button" className="dugme" onClick={async () => {
    const ok = await ekleSatir('shopping_items', eklenecek.map((m) => ({ name: m.name, ...alinacak(m.eksik, m.unit), category: kategoriTahmin(m.name) })));
    if (ok) bildir({ baslik: `${eklenecek.length} malzeme listeye eklendi` });
  }}><ShoppingBasket size={18} />{eklenecek.length} eksiği listeye ekle</button>;
}

export function TarifCekmecesi({ id, kapat, kisiBas, gun }) {
  const { tarifler, stok, uyeler, guncelle, sil, sahip, yemekYaz, bugun } = useVeri();
  const t = tarifler.find((x) => x.id === id);
  const [kisi, setKisi] = useState(kisiBas ?? uyeler.length);
  const [duzenle, setDuzenle] = useState(false);
  if (!t) return null;
  if (duzenle) return <TarifForm tarif={t} kapat={kapat} />;
  const m = malzemeDurumu(t, stok, kisi);
  return (
    <Cekmece baslik={t.name} kapat={kapat}>
      <dl className="bilgiler yatay"><div><dt>Hazırlama</dt><dd>{t.prep_min} dk</dd></div><div><dt>Pişirme</dt><dd>{t.cook_min} dk</dd></div><div><dt>Toplam</dt><dd>{t.prep_min + t.cook_min} dk</dd></div><div><dt>Zorluk</dt><dd>{ZORLUK[t.difficulty]}</dd></div></dl>
      <div className="alan"><span className="alan-etiket">Kaç kişilik</span><Sayac etiket="Kişi sayısı" deger={kisi} degistir={setKisi} birim="kişi" /></div>
      <h3>Malzemeler</h3>
      <ul className="malzemeler">{m.map((x) => <li key={x.name} className={x.durum}><span>{x.name}</span><span>{sayi(x.quantity)} {x.unit}</span><small>{DURUM[x.durum]}{x.durum === 'az' && `, ${sayi(x.eksik)} ${x.unit} eksik`}</small></li>)}</ul>
      <EksikDugmesi eksikler={m.filter((x) => x.eksik > 0)} />
      <h3>Hazırlanışı</h3>
      <ol className="adimlar">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      <div className="alan"><span className="alan-etiket">Menüye ekle</span>
        <GunSerisi etiket="Menü günü" deger={gun} gunler={aralik(bugun, 7)} sec={async (g) => { if (await yemekYaz(g, t.meal, t.name, t.id)) { bildir({ baslik: `${t.name}, ${yakin(g, bugun).toLocaleLowerCase('tr')} menüsünde` }); kapat(); } }} /></div>
      <div className="dugmeler">
        <button type="button" className="dugme" aria-pressed={t.favorite} onClick={() => guncelle('recipes', t, { favorite: !t.favorite })}><Heart size={17} className="kalp" fill={t.favorite ? 'currentColor' : 'none'} />{t.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}</button>
        <button type="button" className="dugme" onClick={() => setDuzenle(true)}>Tarifi düzenle</button>
      </div>
      {sahip && <OnayliDugme onay={`"${t.name}" tarifi silinsin`} yap={() => { sil('recipes', t); kapat(); }}>Tarifi sil</OnayliDugme>}
    </Cekmece>
  );
}

export function FikirCekmecesi({ ogun, gun, kapat }) {
  const { tarifler, stok, uyeler, yemekYaz, bugun } = useVeri();
  const [kisi, setKisi] = useState(uyeler.length);
  const [sure, setSure] = useState(0);
  // Sevmediğin malzemeler kişiye özeldir, bu cihazda kalır.
  const [haric, setHaric] = useState(localStorage.getItem('yuva-haric') ?? '');
  const [acik, setAcik] = useState(null);
  if (acik) return <TarifCekmecesi id={acik} kisiBas={kisi} gun={gun} kapat={kapat} />;
  const sonuc = oner(tarifler, stok, { ogun, kisi, enCokDakika: sure || Infinity, haric: haric.split(',') }).slice(0, 8);
  return (
    <Cekmece baslik={`${OGUN[ogun]} fikirleri`} kapat={kapat}>
      <div className="fikir-ayar">
        <div className="alan"><span className="alan-etiket">Kaç kişi</span><Sayac etiket="Kişi sayısı" deger={kisi} degistir={setKisi} /></div>
        <Alan etiket="En çok süre"><select value={sure} onChange={(e) => setSure(Number(e.target.value))}><option value="0">Fark etmez</option>{[15, 30, 45, 60].map((d) => <option key={d} value={d}>{d} dakika</option>)}</select></Alan>
      </div>
      <Alan etiket="Olmasın" ipucu="Virgülle ayır: sucuk, patlıcan"><input value={haric} onChange={(e) => { setHaric(e.target.value); localStorage.setItem('yuva-haric', e.target.value); }} /></Alan>
      {sonuc.map(({ tarif, malzemeler, eksikler }, i) => (
        <motion.article key={tarif.id} className="fikir-kart" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.045, duration: 0.36, ease: [0.16, 1, 0.3, 1] }}>
          <button type="button" className="fikir-ad" onClick={() => setAcik(tarif.id)}><strong>{tarif.name}</strong><span>{tarif.prep_min + tarif.cook_min} dk, {ZORLUK[tarif.difficulty].toLocaleLowerCase('tr')}</span></button>
          <p className={eksikler.length ? 'eksik' : 'hepsi-var'}>{eksikler.length ? `Eksik: ${eksikler.map((e) => e.name).join(', ')}` : 'Malzemelerin hepsi evde'}</p>
          <p className="evdekiler">Evde: {malzemeler.filter((m) => m.durum !== 'yok').map((m) => m.name).join(', ')}</p>
          <div className="dugmeler"><button type="button" className="dugme ana" onClick={async () => { if (await yemekYaz(gun, ogun, tarif.name, tarif.id)) { bildir({ baslik: `${tarif.name} ${yakin(gun, bugun).toLocaleLowerCase('tr')} menüsüne yazıldı` }); kapat(); } }}>Bunu yapalım</button><EksikDugmesi eksikler={eksikler} /></div>
        </motion.article>))}
      {!sonuc.length && <Bos baslik={stok.length ? 'Bu seçimlerle uygun tarif çıkmadı' : 'Önce evde ne olduğunu bilmem gerek'}>
        {stok.length ? <p>Süreyi uzat ya da hariç tuttuklarını azalt.</p> : <a className="dugme ana" href="#envanter" onClick={kapat}>Envantere ürün ekle</a>}</Bos>}
    </Cekmece>
  );
}

export function TarifForm({ tarif, kapat }) {
  const { tarifKaydet, uyeler } = useVeri();
  const [f, setF] = useState(tarif ? { ...tarif, adimlar: tarif.steps.join('\n') } : { name: '', meal: 'aksam', prep_min: 10, cook_min: 20, difficulty: 'kolay', servings: uyeler.length, adimlar: '', malzemeler: [{ name: '', quantity: 1, unit: 'adet' }] });
  const [hata, setHata] = useState({});
  const yaz = (d) => { setF((o) => ({ ...o, ...d })); setHata({}); };
  const mYaz = (i, d) => yaz({ malzemeler: f.malzemeler.map((m, k) => (k === i ? { ...m, ...d } : m)) });
  async function kaydet(e) {
    e.preventDefault();
    const malzemeler = f.malzemeler.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), unit: m.unit, quantity: Number(String(m.quantity).replace(',', '.')) }));
    const h = { ...(!f.name.trim() && { name: 'Tarife bir ad ver.' }), ...(!malzemeler.length ? { m: 'En az bir malzeme yaz.' } : malzemeler.some((m) => !(m.quantity > 0)) && { m: 'Miktarları sıfırdan büyük yaz.' }) };
    if (Object.keys(h).length) return setHata(h);
    const dk = (n) => Math.max(0, Math.round(Number(n)) || 0);
    if (await tarifKaydet(tarif?.id ?? null, { name: f.name.trim(), meal: f.meal, prep_min: dk(f.prep_min), cook_min: dk(f.cook_min), difficulty: f.difficulty, servings: f.servings, steps: f.adimlar.split('\n').map((s) => s.trim()).filter(Boolean) }, malzemeler)) kapat();
  }
  return (
    <Cekmece baslik={tarif ? 'Tarifi düzenle' : 'Yeni tarif'} kapat={kapat}>
      <form className="form" onSubmit={kaydet} noValidate>
        <Alan etiket="Yemek adı" hata={hata.name}><input value={f.name} maxLength="80" onChange={(e) => yaz({ name: e.target.value })} /></Alan>
        <Secim etiket="Öğün" deger={f.meal} sec={(meal) => yaz({ meal })} secenekler={Object.entries(OGUN)} />
        <div className="ikili"><Alan etiket="Hazırlama (dk)"><input type="number" min="0" value={f.prep_min} onChange={(e) => yaz({ prep_min: e.target.value })} /></Alan><Alan etiket="Pişirme (dk)"><input type="number" min="0" value={f.cook_min} onChange={(e) => yaz({ cook_min: e.target.value })} /></Alan></div>
        <div className="ikili"><Alan etiket="Zorluk"><select value={f.difficulty} onChange={(e) => yaz({ difficulty: e.target.value })}>{Object.entries(ZORLUK).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></Alan>
          <div className="alan"><span className="alan-etiket">Kaç kişilik</span><Sayac etiket="Kişi" deger={f.servings} degistir={(servings) => yaz({ servings })} /></div></div>
        <fieldset className="alan"><legend className="alan-etiket">Malzemeler</legend>
          {f.malzemeler.map((m, i) => <div className="malzeme-satir" key={i}><input aria-label="Malzeme" placeholder="Un" value={m.name} maxLength="80" onChange={(e) => mYaz(i, { name: e.target.value })} /><input aria-label="Miktar" inputMode="decimal" value={m.quantity} onChange={(e) => mYaz(i, { quantity: e.target.value })} />
            <select aria-label="Birim" value={m.unit} onChange={(e) => mYaz(i, { unit: e.target.value })}>{BIRIMLER.map((b) => <option key={b}>{b}</option>)}</select><button type="button" className="ikon-dugme" aria-label="Malzemeyi çıkar" onClick={() => yaz({ malzemeler: f.malzemeler.filter((_, k) => k !== i) })}><X size={18} /></button></div>)}
          {hata.m && <span className="alan-hata" role="alert">{hata.m}</span>}
          <button type="button" className="dugme kucuk" onClick={() => yaz({ malzemeler: [...f.malzemeler, { name: '', quantity: 1, unit: 'adet' }] })}><Plus size={16} />Malzeme ekle</button></fieldset>
        <Alan etiket="Hazırlanışı" ipucu="Her adımı yeni satıra yaz."><textarea rows="6" value={f.adimlar} onChange={(e) => yaz({ adimlar: e.target.value })} /></Alan>
        <button className="dugme ana">Tarifi kaydet</button>
      </form>
    </Cekmece>
  );
}

export function Yemek() {
  const { yemekler, tarifler, bugun } = useVeri();
  const [sekme, setSekme] = useState('hafta');
  const [hafta, setHafta] = useState(haftaBasi(bugun));
  const [ogun, setOgun] = useState(null);
  const [fikir, setFikir] = useState(null);
  const [tarif, setTarif] = useState(null);
  const [ara, setAra] = useState('');
  const liste = tarifler.filter((t) => sade(t.name).includes(sade(ara))).sort((a, b) => b.favorite - a.favorite);
  return (
    <>
      <header className="sayfa-bas"><h1>Yemek planı</h1></header>
      <div className="fikirler">
        <button type="button" onClick={() => setFikir('kahvalti')}><Lightbulb size={20} />Kahvaltı fikrim yok</button>
        <button type="button" onClick={() => setFikir('aksam')}><Lightbulb size={20} />Akşam yemeği fikrim yok</button>
      </div>
      <Secim sekme etiket="Görünüm" deger={sekme} sec={setSekme} secenekler={[['hafta', 'Haftalık menü'], ['tarif', 'Tarifler', tarifler.length]]} />
      {sekme === 'hafta' && <>
        <div className="gezgin"><button type="button" className="ikon-dugme" aria-label="Önceki hafta" disabled={ekle(hafta, -7) < ayBasi(bugun, -1)} onClick={() => setHafta(ekle(hafta, -7))}><ChevronLeft size={20} /></button>
          <h2>{kisaGun(hafta)} – {kisaGun(ekle(hafta, 6))}</h2><button type="button" className="ikon-dugme" aria-label="Sonraki hafta" disabled={ekle(hafta, 13) > aySonu(bugun, 1)} onClick={() => setHafta(ekle(hafta, 7))}><ChevronRight size={20} /></button></div>
        <div className="menu-tablo kagit"><div className="menu-bas" aria-hidden="true"><span /><span>Kahvaltı</span><span>Akşam yemeği</span></div>
          {aralik(hafta, 7).map((g) => <div key={g} className={g === bugun ? 'menu-gun bugun' : 'menu-gun'}><span className="menu-tarih"><b>{gunAdi(g)}</b>{kisaGun(g)}</span>
            {Object.keys(OGUN).map((o) => { const y = yemekler.find((x) => x.date === g && x.meal === o); return <button type="button" key={o} className={y ? '' : 'bosluk'} aria-label={`${uzunGun(g)} ${OGUN[o]}: ${y?.title ?? 'boş'}`} onClick={() => setOgun([g, o])}>{y?.title ?? <Plus size={17} />}</button>; })}</div>)}</div>
      </>}
      {sekme === 'tarif' && <>
        <div className="arac"><label className="alan"><span className="alan-etiket">Tarif ara</span><input type="search" value={ara} onChange={(e) => setAra(e.target.value)} /></label><button type="button" className="dugme ana" onClick={() => setTarif('yeni')}><Plus size={18} />Tarif ekle</button></div>
        {liste.length ? <ul className="tarifler">{liste.map((t) => <li key={t.id}><button type="button" onClick={() => setTarif(t.id)}><strong>{t.name}{t.favorite && <Heart size={15} className="kalp" fill="currentColor" />}</strong><span>{OGUN[t.meal]}, {t.prep_min + t.cook_min} dk, {t.servings} kişilik</span></button></li>)}</ul>
          : <Bos baslik={ara ? 'Bu adla tarif yok' : 'Tarif defteri boş'} />}
      </>}
      <AnimatePresence>
        {ogun && <OgunCekmecesi key="o" gun={ogun[0]} ogun={ogun[1]} kapat={() => setOgun(null)} />}
        {fikir && <FikirCekmecesi key="f" ogun={fikir} gun={bugun} kapat={() => setFikir(null)} />}
        {tarif && (tarif === 'yeni' ? <TarifForm key="t" kapat={() => setTarif(null)} /> : <TarifCekmecesi key="t" id={tarif} kapat={() => setTarif(null)} />)}
      </AnimatePresence>
    </>
  );
}
