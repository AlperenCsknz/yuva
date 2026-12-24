import test from 'node:test';
import assert from 'node:assert/strict';
import { bugunIso, haftaBasi, aySonu, ekle, ayBasi } from './tarih.js';
import { donemIsleri, yuzde, genelYuzde, bugunkuIsler } from './ilerleme.js';
import { ayristir, ayniUrun, cevir, kategoriTahmin, alinacak } from './urun.js';
import { oner } from './oneri.js';

test('tarih: Türkiye gece yarısı, hafta ve ay sınırları', () => {
  assert.equal(bugunIso(new Date('2026-12-23T21:30:00Z')), '2026-12-24');
  assert.equal(haftaBasi('2026-12-27'), '2026-12-21');
  assert.equal(haftaBasi('2026-12-21'), '2026-12-21');
  assert.equal(aySonu('2028-02-10'), '2028-02-29');
  assert.equal(ekle('2026-12-31', 1), '2027-01-01');
  assert.equal(ayBasi('2026-12-24', 1), '2027-01-01');
});

test('ilerleme: dönemler karışmaz, ertelenen sayılmaz, ağırlık genele girer', () => {
  const is = (period, due_date, status, weight = 1) => ({ period, due_date, status, weight });
  const isler = [is('gunluk', '2026-12-24', 'tamamlandi'), is('gunluk', '2026-12-24', 'bekliyor'), is('gunluk', '2026-12-24', 'ertelendi'),
    is('gunluk', '2026-12-23', 'bekliyor'), is('haftalik', '2026-12-21', 'bekliyor', 2), is('aylik', '2026-12-05', 'tamamlandi', 4), is('haftalik', '2026-12-20', 'bekliyor')];
  assert.equal(yuzde(donemIsleri(isler, 'gunluk', '2026-12-24')), 50);
  assert.equal(yuzde(donemIsleri(isler, 'haftalik', '2026-12-24')), 0);
  assert.equal(yuzde(donemIsleri(isler, 'aylik', '2026-12-24')), 100);
  assert.equal(yuzde([]), null);
  assert.equal(genelYuzde(isler, '2026-12-24'), 63); // (1+4)/(1+1+2+4)
  assert.equal(bugunkuIsler(isler, '2026-12-24').length, 3); // iki günlük + geciken haftalık
});

test('ürün metni ayrıştırma', () => {
  assert.deepEqual(ayristir('2 litre süt'), { name: 'Süt', quantity: 2, unit: 'litre', category: 'gida' });
  assert.deepEqual(ayristir('yarım kilo peynir'), { name: 'Peynir', quantity: 0.5, unit: 'kg', category: 'gida' });
  assert.deepEqual(ayristir('500gr un'), { name: 'Un', quantity: 500, unit: 'gr', category: 'gida' });
  assert.equal(ayristir('ıslak mendil').name, 'Islak mendil');
  assert.equal(ayristir('ıslak mendil').category, 'temizlik');
  assert.equal(ayristir('yumurta 10').quantity, 10);
  assert.equal(kategoriTahmin('Pilavlık pirinç'), 'gida');
  assert.equal(kategoriTahmin('Tuvalet kâğıdı'), 'temizlik');
});

test('ürün eşleştirme ve birim', () => {
  assert.ok(ayniUrun('Beyaz peynir', 'Peynir'));
  assert.ok(ayniUrun('Tavuk', 'Tavuk göğsü'));
  assert.ok(!ayniUrun('Biber', 'Pul biber'));
  assert.ok(!ayniUrun('Domates salçası', 'Domates'));
  assert.equal(cevir(1, 'kg', 'gr'), 1000);
  assert.equal(cevir(1, 'kg', 'litre'), null);
  assert.deepEqual(alinacak(0.25, 'demet'), { quantity: 1, unit: 'demet' });
  assert.deepEqual(alinacak(3, 'yemek kaşığı'), { quantity: 1, unit: 'adet' });
  assert.deepEqual(alinacak(150, 'gr'), { quantity: 150, unit: 'gr' });
});

test('öneri: az eksikli önde, porsiyon, süre ve hariç tutma', () => {
  const t = (name, malzemeler, ek = {}) => ({ name, meal: 'kahvalti', prep_min: 5, cook_min: 5, servings: 2, favorite: false, malzemeler, ...ek });
  const m = (name, quantity, unit = 'adet') => ({ name, quantity, unit });
  const stok = [m('Yumurta', 4), m('Süt', 1, 'litre')];
  const T = [t('Çok eksik', [m('Yumurta', 1), m('Sucuk', 1), m('Biber', 1)]), t('Omlet', [m('Yumurta', 3), m('Süt', 50, 'ml')]),
    t('Hiç yok', [m('Simit', 1)]), t('Uzun', [m('Yumurta', 1)], { cook_min: 90 })];
  assert.deepEqual(oner(T, stok, { ogun: 'kahvalti', kisi: 2, enCokDakika: 30 }).map((o) => o.tarif.name), ['Omlet', 'Çok eksik']);
  assert.equal(oner(T, stok, { ogun: 'kahvalti', kisi: 4 }).find((o) => o.tarif.name === 'Omlet').eksikler[0].eksik, 2);
  assert.equal(oner(T, stok, { ogun: 'kahvalti', haric: ['sucuk', 'süt', 'yumurta'] }).length, 0);
  assert.equal(oner(T, stok, { ogun: 'aksam' }).length, 0);
});

test('kategori tahmini', () => {
  const beklenen = {
    diger: ['Kolonya', 'Kedi kumu', 'Duş jeli', 'Kum', 'Kedi maması', 'Saç kremi', 'El kremi', 'Diş macunu', 'Şampuan', 'Pil', 'Kalem piller', 'Ampul', 'Hijyenik ped', 'Bebek bezi', 'Kulak çubuğu', 'Islak saç jölesi', 'Yara bandı', 'Peçete', 'Tıraş köpüğü', 'Bebek şampuanı'],
    temizlik: ['Çöp poşeti', 'Bulaşık süngeri', 'Çamaşır suyu', 'Islak mendil', 'Kâğıt havlu', 'Tuvalet kâğıdı', 'Tuz ruhu', 'Mikrofiber bez', 'Toz bezi', 'Bulaşık makinesi tuzu', 'Sabun', 'Yüzey temizleyici', 'Alüminyum folyo', 'Oda spreyi', 'Çamaşır yumuşatıcısı'],
    gida: ['Krema', 'Krem peynir', 'Kedi dili bisküvi', 'Pilavlık pirinç', 'Kumpir', 'Mumbar', 'Tablet çikolata', 'Jelibon', 'Karabiber', 'Bezelye', 'Damacana su', 'Kabartma tozu', 'Nohut konserve', 'Kuşbaşı et', 'Pide', 'Toz şeker', 'Limon', 'Poşet çay', 'Sirke', 'Karbonat', 'Türk kahvesi', 'Peynir', 'Patlıcan', 'Kuru maya', 'Salça', 'Yağ', 'Lahana', 'Pekmez', 'Rulo pasta', 'Mercimek'],
  };
  for (const [k, l] of Object.entries(beklenen)) for (const ad of l) assert.equal(kategoriTahmin(ad), k, ad);
});
