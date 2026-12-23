# Yuva

Evin düzeni, birlikte daha kolay. Aynı evde yaşayanların temizlik, alışveriş, yemek planı ve envanterini tek yerde tutan, kurulabilir web uygulaması.

React, Motion ve Vite ile yazıldı. Hesaplar, veri ve anlık haberleşme Supabase üzerinde; site GitHub Pages'te.

## Geliştirme

```bash
npm install
npm run dev
npm test
```

## Yeni sürüm çıkarma

1. `package.json` içindeki `version` değerini artır.
2. `surumler.json` dosyasının başına aynı sürümü ve notlarını ekle.
3. `main` dalına gönder.

GitHub Actions siteyi yayınlar ve Releases kaydını açar. Açık uygulamalar yeni sürümü 15 dakika içinde ya da pencereye dönünce bulur, kimse yazı yazmıyorken kendini yeniler ve notları gösterir.

## Yetkiler

| | Ev üyesi | Ev sahibi |
|---|---|---|
| Görev, liste, stok, menü ve tarif ekleme, değiştirme | Evet | Evet |
| Görevi kaldırma, tarif silme, bir işi atlama | Hayır | Evet |
| Ev adı, davet kodu, üye çıkarma, üye şifresi yenileme | Hayır | Evet |

Kurallar arayüzde değil veritabanında denetlenir (`supabase/schema.sql`). `src/lib/supabase.js` içindeki anahtar herkese açık olmak üzere tasarlanmıştır. Gizli anahtar bu depoda bulunmaz ve bulunmamalıdır.

## Yeni ev

Supabase SQL ekranında `insert into homes (name) values ('Ev adı');` çalıştır. Hazır görevler, tarifler ve davet kodları kendiliğinden oluşur. `home_invites` tablosundaki `sahip` rolündeki kod bir kez kullanılabilir.

Onay sesi: Kenney (CC0).
