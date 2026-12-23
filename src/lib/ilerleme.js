import { haftaBasi, ekle, ayBasi, aySonu } from './tarih.js';

const aktif = (i) => i.status === 'bekliyor' || i.status === 'tamamlandi';

// Her dönem yalnızca kendi görevlerini sayar: yıkanmayan perde günlük yüzdeyi düşürmez.
export function donemIsleri(isler, donem, bugun) {
  const [bas, son] = donem === 'gunluk' ? [bugun, bugun]
    : donem === 'haftalik' ? [haftaBasi(bugun), ekle(haftaBasi(bugun), 6)]
    : [ayBasi(bugun), aySonu(bugun)];
  return isler.filter((i) => i.period === donem && aktif(i) && i.due_date >= bas && i.due_date <= son);
}
export const yuzde = (isler, agirlik = () => 1) => {
  const top = isler.reduce((t, i) => t + agirlik(i), 0);
  return top ? Math.round((isler.filter((i) => i.status === 'tamamlandi').reduce((t, i) => t + agirlik(i), 0) / top) * 100) : null;
};
export const genelYuzde = (isler, bugun) =>
  yuzde(['gunluk', 'haftalik', 'aylik'].flatMap((d) => donemIsleri(isler, d, bugun)), (i) => i.weight);

// Bugün ilgilenilecekler: bugüne düşen her iş ve bu dönem içinde geciken haftalık/aylık işler.
export function bugunkuIsler(isler, bugun) {
  const geciken = ['haftalik', 'aylik'].flatMap((d) => donemIsleri(isler, d, bugun))
    .filter((i) => i.due_date < bugun && (i.status === 'bekliyor' || bugunTamam(i, bugun)));
  return [...isler.filter((i) => i.due_date === bugun && aktif(i)), ...geciken];
}
const bugunTamam = (i, bugun) => i.completed_at && new Date(new Date(i.completed_at).getTime() + 3 * 36e5).toISOString().slice(0, 10) === bugun;
