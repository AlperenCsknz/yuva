import { ayniUrun, cevir, sade } from './urun.js';

/** Bir tarifin malzemelerini, seçilen kişi sayısına göre evdeki stokla karşılaştırır. */
export function malzemeDurumu(tarif, stok, kisi = tarif.servings) {
  return tarif.malzemeler.map((m) => {
    const gerek = Math.round((Number(m.quantity) * kisi / tarif.servings) * 100) / 100;
    const evde = stok.filter((s) => Number(s.quantity) > 0 && ayniUrun(s.name, m.name));
    if (!evde.length) return { ...m, quantity: gerek, durum: 'yok', eksik: gerek };
    const cevrilen = evde.map((s) => cevir(Number(s.quantity), s.unit, m.unit));
    // Birimler çevrilemiyorsa (3 yumurta, 1 paket...) "var ama miktarı kontrol et" denir.
    if (cevrilen.includes(null)) return { ...m, quantity: gerek, durum: 'belirsiz', eksik: 0 };
    const eksik = Math.round((gerek - cevrilen.reduce((a, b) => a + b, 0)) * 100) / 100;
    return { ...m, quantity: gerek, durum: eksik > 0 ? 'az' : 'var', eksik: Math.max(0, eksik) };
  });
}

/** Evdeki malzemeye en uygun tarifler. Hiçbir malzemesi evde olmayan tarif önerilmez. */
export function oner(tarifler, stok, { ogun, enCokDakika = Infinity, haric = [], kisi }) {
  const yasak = haric.map(sade).filter(Boolean);
  return tarifler
    .filter((t) => t.meal === ogun && t.prep_min + t.cook_min <= enCokDakika)
    .filter((t) => !yasak.some((y) => sade(t.name).includes(y) || t.malzemeler.some((m) => sade(m.name).includes(y))))
    .map((t) => {
      const malzemeler = malzemeDurumu(t, stok, kisi);
      return { tarif: t, malzemeler, eksikler: malzemeler.filter((m) => m.eksik > 0) };
    })
    .filter((o) => o.malzemeler.some((m) => m.durum !== 'yok'))
    .sort((a, b) => a.eksikler.length - b.eksikler.length || b.tarif.favorite - a.tarif.favorite
      || (b.malzemeler.length - b.eksikler.length) - (a.malzemeler.length - a.eksikler.length)
      || a.tarif.prep_min + a.tarif.cook_min - b.tarif.prep_min - b.tarif.cook_min);
}
