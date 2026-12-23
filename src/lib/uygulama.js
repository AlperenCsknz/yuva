import { registerSW } from 'virtual:pwa-register';

// Kurulum teklifi sayfa açılır açılmaz gelebilir; Ayarlar açılana kadar saklanır.
let teklif = null, dinleyen = () => {};
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); teklif = e; dinleyen(e); });
window.addEventListener('appinstalled', () => { teklif = null; dinleyen(null); });
export const kurulumBekle = (f) => { dinleyen = f; f(teklif); return () => { dinleyen = () => {}; }; };

// Biri yazı yazarken ya da pencere açıkken sayfa yenilenmez; ilk uygun anda yeni sürüme geçilir.
const mesgul = () => document.visibilityState === 'visible' && (document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select'));
export function guncellemeyiIzle() {
  const guncelle = registerSW({
    immediate: true,
    onNeedRefresh() {
      const dene = () => { if (!mesgul()) { clearInterval(z); guncelle(true); } };
      const z = setInterval(dene, 3000);
      dene();
    },
    onRegisteredSW(_, kayit) {
      if (!kayit) return;
      const bak = () => navigator.onLine && kayit.update().catch(() => {});
      setInterval(bak, 15 * 60000);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && bak());
    },
  });
}
