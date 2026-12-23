import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from './supabase.js';
import { bugunIso, ayBasi, aySonu } from './tarih.js';
import { bildir } from '../parcalar/Bildirim.jsx';
import { onaySesi } from './ses.js';

const Baglam = createContext(null);
export const useVeri = () => useContext(Baglam);

// PostgREST bir yanıtta en çok 1000 satır döner; fazlası sayfa sayfa okunur.
async function hepsi(sorgu) {
  const satirlar = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sorgu().range(i, i + 999);
    if (error) throw error;
    satirlar.push(...data);
    if (data.length < 1000) return satirlar;
  }
}
const tek = async (sorgu) => { const { data, error } = await sorgu; if (error) throw error; return data; };

// shortcut: önceki, bu ve gelecek ay yüklenir, daha eski geçmiş ekranı istenirse aralığı parametre yap.
const araliktaki = (tablo, sutun, ev) => () => sb.from(tablo).select('*').eq('home_id', ev)
  .gte(sutun, ayBasi(bugunIso(), -1)).lte(sutun, aySonu(bugunIso(), 1)).order(sutun).order('id');

const OKU = {
  homes: async (ev) => tek(sb.from('homes').select('*').eq('id', ev)),
  home_members: async (ev) => (await tek(sb.from('home_members').select('user_id, role, joined_at, profiles(username, display_name, color)').eq('home_id', ev).order('joined_at')))
    .map(({ profiles, ...u }) => ({ ...u, ad: profiles.display_name, kullanici: profiles.username, renk: profiles.color })),
  tasks: (ev) => hepsi(() => sb.from('tasks').select('*').eq('home_id', ev).eq('active', true).order('created_at').order('id')),
  task_occurrences: (ev) => hepsi(araliktaki('task_occurrences', 'due_date', ev)),
  shopping_items: (ev) => tek(sb.from('shopping_items').select('*').eq('home_id', ev).order('created_at', { ascending: false }).limit(600)),
  inventory_items: (ev) => hepsi(() => sb.from('inventory_items').select('*').eq('home_id', ev).order('name').order('id')),
  recipes: async (ev) => (await hepsi(() => sb.from('recipes').select('*, malzemeler:recipe_ingredients(name, quantity, unit, sort)').eq('home_id', ev).order('name').order('id')))
    .map((t) => ({ ...t, malzemeler: t.malzemeler.sort((a, b) => a.sort - b.sort) })),
  meal_plans: (ev) => hepsi(araliktaki('meal_plans', 'date', ev)),
  activity_logs: (ev) => tek(sb.from('activity_logs').select('*').eq('home_id', ev).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(40)),
};
const TABLOLAR = Object.keys(OKU);
const ANLIK = 'yuva-anlik';
const anlikOku = (kisi) => { try { const a = JSON.parse(localStorage.getItem(ANLIK)); return a?.kisi === kisi ? a : null; } catch { return null; } };
export const anlikSil = () => localStorage.removeItem(ANLIK);

export function VeriSaglayici({ kisi, yukleniyor, evsiz, children }) {
  const [anlik] = useState(() => anlikOku(kisi));
  const [ev, setEv] = useState(anlik?.ev ?? null);
  const [t, setT] = useState(anlik?.t ?? null);
  const [durum, setDurum] = useState('baglaniyor'); // baglaniyor | canli | kopuk
  const [evYok, setEvYok] = useState(false);
  const [bugun, setBugun] = useState(bugunIso);
  const sira = useRef({});
  const bekleyen = useRef(0);
  const gorulen = useRef(Date.now());

  const evBul = useCallback(async () => {
    const { data, error } = await sb.from('home_members').select('home_id').eq('user_id', kisi).order('joined_at').limit(1);
    if (error) { setDurum('kopuk'); return; }
    if (!data.length) { anlikSil(); setT(null); setEv(null); setEvYok(true); } else { setEvYok(false); setEv(data[0].home_id); }
  }, [kisi]);

  const yenile = useCallback(async (tablolar = TABLOLAR) => {
    if (!ev) return;
    const no = {};
    for (const a of tablolar) no[a] = sira.current[a] = (sira.current[a] ?? 0) + 1;
    try {
      const gelen = await Promise.all(tablolar.map((a) => OKU[a](ev)));
      // Bu arada yeni bir okuma ya da yazma başladıysa eski yanıtı ekrana basma; yazma bitince yeniden okunur.
      if (bekleyen.current) return;
      setT((o) => { const y = { ...o }; tablolar.forEach((a, i) => { if (sira.current[a] === no[a]) y[a] = gelen[i]; }); return y; });
    } catch { setDurum('kopuk'); }
  }, [ev]);

  useEffect(() => { evBul(); }, [evBul]);

  useEffect(() => {
    if (!ev) return;
    let kuyruk = new Set(), zaman, kapandi = false;
    const uret = () => sb.rpc('gorevleri_uret', { p_home: ev }).then(() => yenile());
    const kanal = sb.channel(`ev:${ev}`, { config: { private: true } })
      .on('broadcast', { event: 'degisti' }, ({ payload }) => {
        kuyruk.add(payload.tablo);
        clearTimeout(zaman);
        zaman = setTimeout(() => {
          if (kuyruk.has('home_members')) evBul();
          yenile([...kuyruk].filter((a) => OKU[a])); kuyruk = new Set();
        }, 120);
      });
    sb.realtime.setAuth().then(() => {
      if (kapandi) return;
      // Bağlantı her kurulduğunda tamamı yeniden okunur; kopukken kaçan değişiklik kalmaz.
      kanal.subscribe((d) => { if (d === 'SUBSCRIBED') { setDurum('canli'); yenile(); } else if (d !== 'CLOSED') setDurum('kopuk'); });
    });
    uret();
    const kontrol = () => {
      if (document.visibilityState === 'hidden') { gorulen.current = Date.now(); return; }
      const b = bugunIso();
      setBugun((e) => { if (e !== b) uret(); return b; });
      if (Date.now() - gorulen.current > 20000) { evBul(); yenile(); }
      gorulen.current = Date.now();
    };
    const dakika = setInterval(() => { if (document.visibilityState === 'visible') kontrol(); }, 60000);
    const cevrimdisi = () => setDurum('kopuk');
    const cevrimici = () => { evBul(); yenile(); };
    document.addEventListener('visibilitychange', kontrol);
    window.addEventListener('offline', cevrimdisi);
    window.addEventListener('online', cevrimici);
    return () => {
      kapandi = true; clearTimeout(zaman); clearInterval(dakika); sb.removeChannel(kanal);
      document.removeEventListener('visibilitychange', kontrol);
      window.removeEventListener('offline', cevrimdisi);
      window.removeEventListener('online', cevrimici);
    };
  }, [ev, yenile, evBul]);

  const hazir = t && TABLOLAR.every((a) => t[a]);
  useEffect(() => {
    if (!hazir) return;
    const z = setTimeout(() => { try { localStorage.setItem(ANLIK, JSON.stringify({ kisi, ev, t })); } catch { /* yer yoksa anlık kopya olmaz */ } }, 800);
    return () => clearTimeout(z);
  }, [t, hazir, kisi, ev]);

  const islemler = useMemo(() => {
    /** Önce ekranda uygula, sonra sunucuya yaz, sonra gerçeği oku. Başarısızsa ekran gerçeğe döner. */
    async function yaz(tablo, uygula, istek, { cakisma } = {}) {
      bekleyen.current++;
      if (uygula) setT((o) => ({ ...o, [tablo]: uygula(o[tablo]) }));
      let sonuc;
      try { sonuc = await istek(); } catch (error) { sonuc = { error }; }
      bekleyen.current--;
      if (sonuc.error || (cakisma && !sonuc.data?.length)) {
        const kod = sonuc.error?.message;
        bildir({
          tur: 'hata',
          baslik: !sonuc.error || kod === 'degisti' ? 'Bu kayıt az önce değişmiş, güncel hali yüklendi'
            : sonuc.error.code === '42501' ? 'Bunu yalnızca ev sahibi yapabilir'
            : sonuc.error.code === '23505' ? 'Bu kayıt zaten var'
            : 'Değişiklik kaydedilemedi, bağlantını kontrol et',
        });
        await yenile();
        return null;
      }
      yenile([tablo, 'activity_logs']);
      return sonuc.data ?? true;
    }
    // Art arda gelen kendi düzenlemelerimiz çakışma sayılmasın: sırayla yazılır, damga zinciri izlenir.
    const zincir = {}, devami = {};
    const guncelle = (tablo, satir, degisen) => yaz(tablo, (s) => s.map((x) => (x.id === satir.id ? { ...x, ...degisen } : x)),
      () => (zincir[satir.id] = (zincir[satir.id] ?? Promise.resolve()).then(async () => {
        let damga = satir.updated_at;
        while (devami[damga]) damga = devami[damga];
        const s = await sb.from(tablo).update(degisen).eq('id', satir.id).eq('updated_at', damga).select('id, updated_at');
        if (s.data?.length) devami[damga] = s.data[0].updated_at;
        return s;
      })), { cakisma: true });
    const ekleSatir = (tablo, satirlar) => {
      const dizi = [].concat(satirlar).map((s) => ({ ...s, home_id: ev }));
      return yaz(tablo, null, () => sb.from(tablo).insert(dizi).select());
    };
    const sil = (tablo, satir) => yaz(tablo, (s) => s.filter((x) => x.id !== satir.id), () => sb.from(tablo).delete().eq('id', satir.id));

    async function isDegistir(is) {
      const tamam = is.status !== 'tamamlandi';
      const status = tamam ? 'tamamlandi' : 'bekliyor';
      if (tamam) { onaySesi(); bildir({ tur: 'tamam', baslik: is.title, eylem: { ad: 'Geri al', yap: () => isDegistir({ ...is, status }) } }); }
      await yaz('task_occurrences',
        (s) => s.map((x) => (x.id === is.id ? { ...x, status, completed_by: tamam ? kisi : null, completed_at: tamam ? new Date().toISOString() : null } : x)),
        () => sb.from('task_occurrences').update({ status }).eq('id', is.id).eq('status', is.status).select('id'), { cakisma: true });
    }
    async function alindiDegistir(u) {
      const bought = !u.bought;
      if (bought) onaySesi();
      const ok = await yaz('shopping_items',
        (s) => s.map((x) => (x.id === u.id ? { ...x, bought, bought_by: bought ? kisi : null, bought_at: bought ? new Date().toISOString() : null } : x)),
        () => sb.from('shopping_items').update({ bought }).eq('id', u.id).eq('bought', u.bought).select('id'), { cakisma: true });
      return ok && bought;
    }
    return {
      yaz, guncelle, ekleSatir, sil, isDegistir, alindiDegistir,
      isErtele: (is, tarih) => yaz('task_occurrences', null, () => sb.rpc('gorev_ertele', { p_id: is.id, p_tarih: tarih })),
      stokDegistir: (s, fark) => yaz('inventory_items', (l) => l.map((x) => (x.id === s.id ? { ...x, quantity: Math.max(0, Number(x.quantity) + fark) } : x)),
        () => sb.rpc('stok_degistir', { p_id: s.id, p_fark: fark })),
      yemekYaz: (date, meal, title, recipe_id = null) => yaz('meal_plans',
        (l) => [...l.filter((x) => x.date !== date || x.meal !== meal), { id: `${date}${meal}`, date, meal, title, recipe_id }],
        () => sb.from('meal_plans').upsert({ home_id: ev, date, meal, title, recipe_id }, { onConflict: 'home_id,date,meal' }).select()),
      gorevKaydet: async (gorev, alanlar) => {
        const ok = await (gorev ? guncelle('tasks', gorev, alanlar) : ekleSatir('tasks', alanlar));
        if (ok) yenile(['task_occurrences']);
        return ok;
      },
      tarifKaydet: (id, p_tarif, p_malzemeler) => yaz('recipes', null, () => sb.rpc('tarif_kaydet', { p_home: ev, p_id: id, p_tarif, p_malzemeler })),
    };
  }, [ev, kisi, yenile]);

  if (evYok) return evsiz(evBul);
  if (!hazir) return yukleniyor(durum === 'kopuk', () => { evBul(); yenile(); });

  const uyeler = t.home_members;
  const deger = {
    ...islemler, yenile, durum, bugun, ev: t.homes[0], uyeler, ben: uyeler.find((u) => u.user_id === kisi) ?? { user_id: kisi, ad: '', renk: '#409B46', role: 'uye' },
    uye: (id) => uyeler.find((u) => u.user_id === id),
    gorevler: t.tasks, isler: t.task_occurrences, alisveris: t.shopping_items, stok: t.inventory_items,
    tarifler: t.recipes, yemekler: t.meal_plans, hareketler: t.activity_logs,
  };
  deger.sahip = deger.ben.role === 'sahip';
  return <Baglam.Provider value={deger}>{children}</Baglam.Provider>;
}
