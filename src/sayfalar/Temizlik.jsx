import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Plus, CalendarPlus } from 'lucide-react';
import { useVeri } from '../lib/veri.jsx';
import { donemIsleri, yuzde } from '../lib/ilerleme.js';
import { ayBasi, aySonu, yakin } from '../lib/tarih.js';
import { GorevForm, IsDetayKatmani, IsSatiri, tekrarMetni } from '../parcalar/Isler.jsx';
import { Avatar, Bos, Secim, Isiklar } from '../parcalar/ui.jsx';
import { bildir } from '../parcalar/Bildirim.jsx';

const SEKMELER = [['gunluk', 'Günlük'], ['haftalik', 'Haftalık'], ['aylik', 'Aylık'], ['rutin', 'Rutinler'], ['gecmis', 'Geçmiş']];

export function Temizlik() {
  const { isler, gorevler, bugun, uye, uyeler, ekleSatir } = useVeri();
  const [sekme, setSekme] = useState('gunluk');
  const [detay, setDetay] = useState(null);
  const [form, setForm] = useState(null); // 'yeni' | görev
  const [kisiler, setKisiler] = useState(false);
  const liste = ['gunluk', 'haftalik', 'aylik'].includes(sekme) ? donemIsleri(isler, sekme, bugun).sort((a, b) => (a.status === 'tamamlandi') - (b.status === 'tamamlandi') || a.due_date.localeCompare(b.due_date)) : [];
  const biten = isler.filter((i) => i.status === 'tamamlandi').sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  const buAy = (i) => i.due_date >= ayBasi(bugun) && i.due_date <= aySonu(bugun);

  async function buguneEkle(g) {
    const ok = await ekleSatir('task_occurrences', { task_id: g.id, title: g.title, period: g.period, weight: g.weight, assigned_to: g.assigned_to, due_date: bugun });
    if (ok) bildir({ baslik: `${g.title} bugüne eklendi` });
  }
  return (
    <>
      <header className="sayfa-bas satirli"><h1>Temizlik</h1><button type="button" className="dugme ana" onClick={() => setForm('yeni')}><Plus size={18} />Görev ekle</button></header>
      <Secim sekme etiket="Dönem" deger={sekme} sec={setSekme} secenekler={SEKMELER.map(([d, ad]) => { const y = yuzde(donemIsleri(isler, d, bugun)); return [d, ad, y == null ? null : `%${y}`]; })} />

      {liste.length > 0 && <><div className="isik-serit"><Isiklar isler={liste} /></div>
        <ul className="liste kagit">{liste.map((i) => <IsSatiri key={i.id} is={i} ac={(x) => setDetay(x.id)} gunuGizle={sekme === 'gunluk'} />)}</ul></>}
      {!liste.length && ['gunluk', 'haftalik', 'aylik'].includes(sekme) && <Bos baslik="Bu dönem için iş yok"><button type="button" className="dugme" onClick={() => setForm('yeni')}>Görev ekle</button></Bos>}

      {sekme === 'rutin' && [['gunluk', 'Günlük'], ['haftalik', 'Haftalık'], ['aylik', 'Aylık']].map(([d, ad]) => { const l = gorevler.filter((g) => g.period === d); return l.length > 0 && (
        <section key={d} className="grup"><h2>{ad}</h2><ul className="liste kagit">{l.map((g) => (
          <li key={g.id} className="satir"><button type="button" className="satir-govde" onClick={() => setForm(g)}><span className="satir-ad">{g.title}</span><span className="satir-alt">{tekrarMetni(g)}</span></button>
            <Avatar uye={uye(g.assigned_to)} />
            {g.repeat === 'gerektikce' && <button type="button" className="dugme kucuk" disabled={isler.some((i) => i.task_id === g.id && i.due_date === bugun)} onClick={() => buguneEkle(g)}><CalendarPlus size={16} />Bugüne ekle</button>}
          </li>))}</ul></section>); })}

      {sekme === 'gecmis' && <>
        <button type="button" className="dugme" aria-expanded={kisiler} onClick={() => setKisiler(!kisiler)}>{kisiler ? 'Kişi dağılımını gizle' : 'Kişi dağılımını göster'}</button>
        {kisiler && <table className="tablo"><caption>Bu ay</caption><thead><tr><th>Kişi</th><th>Tamamladığı</th><th>Bekleyen</th></tr></thead><tbody>
          {uyeler.map((u) => <tr key={u.user_id}><td><Avatar uye={u} /> {u.ad}</td><td>{isler.filter((i) => buAy(i) && i.completed_by === u.user_id).length}</td>
            <td>{isler.filter((i) => buAy(i) && i.due_date <= bugun && i.status === 'bekliyor' && i.assigned_to === u.user_id).length}</td></tr>)}</tbody></table>}
        {biten.length ? <ul className="liste kagit">{biten.slice(0, 120).map((i) => <IsSatiri key={i.id} is={i} ac={(x) => setDetay(x.id)} />)}</ul>
          : <Bos baslik="Henüz tamamlanan iş yok"><p>Bitirdiğin işler, yapan kişi ve saatiyle burada kalır.</p></Bos>}
      </>}

      <IsDetayKatmani id={detay} kapat={() => setDetay(null)} />
      <AnimatePresence>{form && <GorevForm key="form" gorev={form === 'yeni' ? null : form} kapat={() => setForm(null)} />}</AnimatePresence>
    </>
  );
}
