import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Pencil } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { yakin, aralik, uzunGun, saatDakika, gunKisa, gunNo, ekle } from '../lib/tarih.js';
import { Alan, Avatar, Cekmece, KayanSatir, OnayliDugme, Secim, Tik } from './ui.jsx';

const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export const tekrarMetni = (g) => ({
  gun: 'Her gün', hafta: g.weekdays.length === 7 ? 'Her gün' : `Haftada ${g.weekdays.length}: ${[...g.weekdays].sort().map((n) => GUNLER[n - 1]).join(', ')}`,
  ay: `Her ayın ${g.month_day}. günü`, aralik: `${g.every_days} günde bir`, tek: 'Bir kez', gerektikce: 'Gerektiğinde',
})[g.repeat];

export function IsSatiri({ is, ac, gunuGizle }) {
  const { isDegistir, uye, bugun } = useVeri();
  const tamam = is.status === 'tamamlandi';
  const gecikti = !tamam && is.due_date < bugun;
  const alt = tamam ? `${uye(is.completed_by)?.ad ?? 'Eski üye'}, ${yakin(is.due_date, bugun).toLocaleLowerCase('tr')} ${saatDakika(is.completed_at)}` : [gecikti && 'Gecikti', !gunuGizle && yakin(is.due_date, bugun)].filter(Boolean).join(', ');
  return (
    <KayanSatir sinif={tamam ? 'tamam' : ''} tamam={tamam} kaydir={() => isDegistir(is)}>
      <Tik acik={tamam} ad={is.title} onClick={() => isDegistir(is)} />
      <button type="button" className="satir-govde" onClick={() => ac(is)}>
        <span className="satir-ad">{is.title}</span>{alt && <span className={gecikti ? 'satir-alt uyari' : 'satir-alt'}>{alt}</span>}
      </button>
      <Avatar uye={uye(tamam ? is.completed_by : is.assigned_to)} />
    </KayanSatir>
  );
}

export function KisiSecimi({ deger, sec, etiket = 'Kim yapacak' }) {
  const { uyeler } = useVeri();
  return (
    <div className="kisi-secimi" role="group" aria-label={etiket}>
      <button type="button" className="hap" aria-pressed={!deger} onClick={() => sec(null)}>Ortak</button>
      {uyeler.map((u) => <button type="button" key={u.user_id} className="hap" aria-pressed={deger === u.user_id} onClick={() => sec(u.user_id)}><Avatar uye={u} boy={22} />{u.ad}</button>)}
    </div>
  );
}

export const GunSerisi = ({ gunler, deger, sec, etiket }) => (
  <div className="gun-serisi" role="group" aria-label={etiket}>
    {gunler.map((g) => <button type="button" key={g} aria-pressed={g === deger} aria-label={uzunGun(g)} onClick={() => sec(g)}><small>{gunKisa(g)}</small>{gunNo(g)}</button>)}
  </div>
);

/** Tek bir günün işi: tamamla, devret, ertele, not al. */
export function IsDetay({ id, kapat }) {
  const { isler, gorevler, guncelle, isDegistir, isErtele, uye, bugun, sahip } = useVeri();
  const is = isler.find((i) => i.id === id);
  const [not, setNot] = useState(is?.note ?? '');
  const [duzenle, setDuzenle] = useState(false);
  if (!is) return null;
  const gorev = gorevler.find((g) => g.id === is.task_id);
  const son = isler.filter((i) => i.task_id === is.task_id && i.status === 'tamamlandi' && i.id !== is.id).sort((a, b) => (a.completed_at < b.completed_at ? 1 : -1))[0];
  const sonraki = isler.find((i) => i.task_id === is.task_id && i.status === 'bekliyor' && i.due_date > is.due_date && i.due_date > bugun);
  const tamam = is.status === 'tamamlandi';
  if (duzenle && gorev) return <GorevForm gorev={gorev} kapat={kapat} />;
  return (
    <Cekmece baslik={is.title} kapat={kapat}>
      <dl className="bilgiler">
        <div><dt>Günü</dt><dd>{uzunGun(is.due_date)}</dd></div>
        {gorev && <div><dt>Tekrar</dt><dd>{tekrarMetni(gorev)}</dd></div>}
        {tamam && <div><dt>Yapan</dt><dd>{uye(is.completed_by)?.ad ?? 'Eski üye'}, {saatDakika(is.completed_at)}</dd></div>}
        <div><dt>Son yapılış</dt><dd>{son ? `${yakin(son.due_date, bugun)}, ${uye(son.completed_by)?.ad ?? 'Eski üye'}` : 'Henüz yok'}</dd></div>
        {sonraki && <div><dt>Sonraki</dt><dd>{yakin(sonraki.due_date, bugun)}</dd></div>}
      </dl>
      <button type="button" className={tamam ? 'dugme' : 'dugme ana'} onClick={() => { isDegistir(is); kapat(); }}>{tamam ? 'Tamamlanmadı olarak işaretle' : 'Tamamla'}</button>
      {!tamam && <>
        <div className="alan"><span className="alan-etiket">Kim yapacak</span><KisiSecimi deger={is.assigned_to} sec={(assigned_to) => guncelle('task_occurrences', is, { assigned_to })} /></div>
        <div className="alan"><span className="alan-etiket">Başka güne ertele</span>
          <GunSerisi etiket="Erteleme günü" gunler={aralik(ekle(bugun, 1), 7).filter((g) => g !== is.due_date)} sec={async (g) => { kapat(); await isErtele(is, g); }} /></div>
      </>}
      <Alan etiket="Not"><textarea rows="2" maxLength="300" value={not} onChange={(e) => setNot(e.target.value)} onBlur={() => not !== is.note && guncelle('task_occurrences', is, { note: not })} /></Alan>
      {gorev && <button type="button" className="dugme sade" onClick={() => setDuzenle(true)}><Pencil size={17} />Görevi düzenle</button>}
      {!tamam && sahip && <button type="button" className="dugme sade" onClick={() => { guncelle('task_occurrences', is, { status: 'iptal' }); kapat(); }}>Bu seferlik atla</button>}
    </Cekmece>
  );
}

const sinirla = (n, enCok) => Math.min(enCok, Math.max(1, Math.round(Number(n)) || 1));
const donem = (f) => ({ gun: 'gunluk', hafta: 'haftalik', ay: 'aylik', tek: 'gunluk', aralik: f.every_days < 14 ? 'haftalik' : 'aylik' })[f.repeat] ?? f.period;

export function GorevForm({ gorev, kapat }) {
  const { gorevKaydet, sahip, bugun } = useVeri();
  const [f, setF] = useState(gorev ?? { title: '', period: 'haftalik', repeat: 'hafta', weekdays: [], month_day: 1, every_days: 3, start_date: bugun, weight: 2, assigned_to: null, note: '' });
  const [hata, setHata] = useState({});
  const [bekle, setBekle] = useState(false);
  const yaz = (d) => { setF((o) => ({ ...o, ...d })); setHata({}); };
  async function kaydet(e) {
    e.preventDefault();
    const title = f.title.trim();
    const h = { ...(!title && { title: 'Göreve bir ad ver.' }), ...(f.repeat === 'hafta' && !f.weekdays.length && { weekdays: 'En az bir gün seç.' }) };
    if (Object.keys(h).length) return setHata(h);
    setBekle(true);
    const { period, repeat, weekdays, month_day, every_days, start_date, weight, assigned_to } = f;
    const ok = await gorevKaydet(gorev, { title, period: donem(f) ?? period, repeat, weekdays, month_day: sinirla(month_day, 31), every_days: sinirla(every_days, 365), start_date, weight, assigned_to });
    setBekle(false);
    if (ok) kapat();
  }
  return (
    <Cekmece baslik={gorev ? 'Görevi düzenle' : 'Yeni görev'} kapat={kapat}>
      <form className="form" onSubmit={kaydet} noValidate>
        <Alan etiket="Görev adı" hata={hata.title}><input value={f.title} maxLength="80" autoFocus={!gorev} onChange={(e) => yaz({ title: e.target.value })} /></Alan>
        <Alan etiket="Ne sıklıkla">
          <select value={f.repeat} onChange={(e) => yaz({ repeat: e.target.value })}>
            <option value="gun">Her gün</option><option value="hafta">Haftanın belirli günleri</option><option value="ay">Ayda bir</option>
            <option value="aralik">Belirli aralıklarla</option><option value="tek">Bir kez</option><option value="gerektikce">Gerektiğinde</option>
          </select>
        </Alan>
        {f.repeat === 'hafta' && <div className="alan"><span className="alan-etiket">Günler</span>
          <div className="gun-serisi" role="group" aria-label="Günler">{GUNLER.map((g, i) => { const n = i + 1, var_ = f.weekdays.includes(n);
            return <button type="button" key={g} aria-pressed={var_} onClick={() => yaz({ weekdays: var_ ? f.weekdays.filter((x) => x !== n) : [...f.weekdays, n] })}>{g}</button>; })}</div>
          {hata.weekdays && <span className="alan-hata" role="alert">{hata.weekdays}</span>}</div>}
        {f.repeat === 'ay' && <Alan etiket="Ayın kaçında" ipucu="Kısa aylarda ayın son gününe alınır."><input type="number" min="1" max="31" required value={f.month_day} onChange={(e) => yaz({ month_day: e.target.value })} /></Alan>}
        {f.repeat === 'aralik' && <Alan etiket="Kaç günde bir"><input type="number" min="1" max="365" required value={f.every_days} onChange={(e) => yaz({ every_days: e.target.value })} /></Alan>}
        {(f.repeat === 'tek' || f.repeat === 'aralik') && <Alan etiket={f.repeat === 'tek' ? 'Günü' : 'Başlangıç'}><input type="date" min={gorev ? undefined : bugun} required value={f.start_date} onChange={(e) => e.target.value && yaz({ start_date: e.target.value })} /></Alan>}
        <div className="alan"><span className="alan-etiket">Kim yapacak</span><KisiSecimi deger={f.assigned_to} sec={(assigned_to) => yaz({ assigned_to })} /></div>
        <div className="alan"><span className="alan-etiket">Ağırlığı</span><Secim etiket="Ağırlık" deger={f.weight} sec={(weight) => yaz({ weight })} secenekler={[[1, 'Hafif'], [2, 'Normal'], [3, 'Ağır']]} />
          <span className="alan-ipucu">Genel ev düzeni yüzdesini ne kadar etkileyeceğini belirler.</span></div>
        <button className="dugme ana" disabled={bekle}>{gorev ? 'Değişiklikleri kaydet' : 'Görevi ekle'}</button>
        {gorev && sahip && <OnayliDugme onay={`"${gorev.title}" kaldırılsın`} yap={async () => { if (await gorevKaydet(gorev, { active: false })) kapat(); }}>Görevi kaldır</OnayliDugme>}
      </form>
    </Cekmece>
  );
}

export const IsDetayKatmani = ({ id, kapat }) => <AnimatePresence>{id && <IsDetay key={id} id={id} kapat={kapat} />}</AnimatePresence>;
