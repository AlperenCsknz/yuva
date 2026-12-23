export const KATEGORILER = { gida: 'Gıda', temizlik: 'Temizlik ve sarf', diger: 'Diğer' };
export const BIRIMLER = ['adet', 'gr', 'kg', 'ml', 'litre', 'paket', 'demet', 'dilim', 'diş', 'yemek kaşığı', 'tatlı kaşığı', 'su bardağı'];
export const STOK_DURUM = { yeterli: 'Yeterli', azaliyor: 'Azalıyor', tukendi: 'Tükendi' };

const TEMIZLIK = ['deterjan', 'yumuşatıcı', 'temizleyici', 'çamaşır suyu', 'sünger', 'çöp poşeti', 'tuvalet kağıdı', 'mendil', 'kağıt havlu', 'bez', 'sabun', 'tablet', 'kireç'];
const DIGER = ['pil', 'ampul', 'peçete', 'şampuan', 'diş macunu', 'diş fırçası', 'mama', 'kum', 'krem', 'tıraş', 'deodorant'];

export const sade = (s) => s.toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u').trim().replace(/\s+/g, ' ');
const kelimeler = (s) => sade(s).split(' ');
// Tek kelimelik ipuçları kelime başında aranır: "pil" pilavı yakalamasın.
const iceriyor = (ad, liste) => liste.some((k) => k.includes(' ') ? ad.includes(k) : ad.split(' ').some((w) => w === k || (k.length > 3 && w.startsWith(k))));
export const kategoriTahmin = (ad) => { const a = sade(ad); return iceriyor(a, TEMIZLIK) ? 'temizlik' : iceriyor(a, DIGER) ? 'diger' : 'gida'; };

const KISALTMA = { kilo: 'kg', kg: 'kg', gram: 'gr', gr: 'gr', g: 'gr', lt: 'litre', l: 'litre', litre: 'litre', ml: 'ml', adet: 'adet', tane: 'adet', paket: 'paket', demet: 'demet', dilim: 'dilim', diş: 'diş' };
/** "2 litre süt", "süt 2 lt", "yarım kilo peynir", "500gr un" */
export function ayristir(metin) {
  const p = metin.trim().replace(/(\d)([a-zçğıöşü]+)/gi, '$1 $2').split(/\s+/);
  let quantity = 1, unit = 'adet';
  const k = p.findIndex((w) => /^\d+([.,]\d+)?$/.test(w) || sade(w) === 'yarım');
  if (k >= 0 && p.length > 1) {
    const deger = sade(p[k]) === 'yarım' ? 0.5 : Number(p[k].replace(',', '.'));
    const birim = p[k + 1] && KISALTMA[sade(p[k + 1])];
    if (deger > 0 && p.length > (birim ? 2 : 1)) { quantity = deger; if (birim) unit = birim; p.splice(k, birim ? 2 : 1); }
  }
  const ad = p.join(' ');
  return { name: ad.charAt(0).toLocaleUpperCase('tr') + ad.slice(1), quantity, unit, category: kategoriTahmin(ad) };
}

const TABAN = { gr: ['kutle', 1], kg: ['kutle', 1000], ml: ['hacim', 1], litre: ['hacim', 1000], 'yemek kaşığı': ['hacim', 15], 'tatlı kaşığı': ['hacim', 5], 'su bardağı': ['hacim', 200] };
/** Miktarı başka birime çevirir; çevrilemiyorsa null (kütle ile hacim karşılaştırılmaz). */
export function cevir(miktar, kaynak, hedef) {
  if (kaynak === hedef) return miktar;
  const a = TABAN[kaynak], b = TABAN[hedef];
  return a && b && a[0] === b[0] ? (miktar * a[1]) / b[1] : null;
}
export const sayi = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 2 }).format(Number(n));
/** Tarif ölçüsünü markette alınabilir ölçüye çevirir: 0,25 demet 1 demet, 3 yemek kaşığı yağ 1 adet olur. */
export const alinacak = (quantity, unit) => unit.includes('kaşığı') || unit === 'su bardağı' || unit === 'dilim' || unit === 'diş' ? { quantity: 1, unit: 'adet' }
  : ['adet', 'paket', 'demet'].includes(unit) ? { quantity: Math.ceil(quantity), unit } : { quantity, unit };
/** Azalan stok için makul başlangıç miktarı. */
export const alinacakStok = (s) => ({ unit: s.unit, quantity: s.unit === 'gr' || s.unit === 'ml' ? 500 : 1 });
export const miktar = (x) => `${sayi(x.quantity)} ${x.unit}`;

// Bu kelimeler ürünü başka bir şeye çevirir: "pul biber" biber, "domates salçası" domates değildir.
const DONUSTUREN = new Set(['pul', 'toz', 'kara', 'salçası', 'suyu', 'sosu', 'turşusu', 'cipsi', 'unu', 'ekmeği', 'çorbası', 'reçeli', 'kabartma']);
export function ayniUrun(a, b) {
  const x = kelimeler(a), y = kelimeler(b);
  const fark = [...x.filter((w) => !y.includes(w)), ...y.filter((w) => !x.includes(w))];
  return !fark.some((w) => DONUSTUREN.has(w)) && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)));
}
