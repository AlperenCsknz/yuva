// Günler 'YYYY-AA-GG' metni olarak taşınır; saat dilimi yalnızca "bugün" hesaplanırken devreye girer.
const TR = 'Europe/Istanbul';
const gun = (iso) => new Date(iso + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);
const bicim = (secenek) => { const f = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', ...secenek }); return (i) => f.format(gun(i)); };

export const bugunIso = (an = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TR }).format(an);
export const saat = (an = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TR, hour: '2-digit', hour12: false }).format(an));
export const ekle = (i, n) => { const d = gun(i); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const haftaGunu = (i) => gun(i).getUTCDay() || 7; // 1 pazartesi, 7 pazar
export const haftaBasi = (i) => ekle(i, 1 - haftaGunu(i));
export const ayBasi = (i, kay = 0) => { const d = gun(i); return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + kay, 1))); };
export const aySonu = (i, kay = 0) => ekle(ayBasi(i, kay + 1), -1);
export const aralik = (bas, n) => Array.from({ length: n }, (_, k) => ekle(bas, k));

export const uzunGun = bicim({ day: 'numeric', month: 'long', weekday: 'long' });
export const kisaGun = bicim({ day: 'numeric', month: 'short' });
export const gunAdi = bicim({ weekday: 'long' });
export const gunKisa = bicim({ weekday: 'short' });
export const ayAdi = bicim({ month: 'long', year: 'numeric' });
export const gunNo = (i) => gun(i).getUTCDate();

export function yakin(i, bugun) {
  if (i === bugun) return 'Bugün';
  if (i === ekle(bugun, 1)) return 'Yarın';
  if (i === ekle(bugun, -1)) return 'Dün';
  return i > bugun && i <= ekle(bugun, 6) ? gunAdi(i) : kisaGun(i);
}
export function once(zaman) {
  const dk = Math.round((Date.now() - new Date(zaman)) / 60000);
  if (dk < 1) return 'şimdi';
  if (dk < 60) return `${dk} dk önce`;
  if (dk < 60 * 12) return `${Math.floor(dk / 60)} sa önce`;
  return new Intl.DateTimeFormat('tr-TR', { timeZone: TR, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(zaman));
}
export const saatDakika = (zaman) => new Intl.DateTimeFormat('tr-TR', { timeZone: TR, hour: '2-digit', minute: '2-digit' }).format(new Date(zaman));
