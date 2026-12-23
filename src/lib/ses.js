// Onay sesi: Kenney "confirmation_002" (CC0). Açılışta yüklenir, tik çizilirken bir kez çalar.
let baglam, tampon;
export const sesAcik = () => localStorage.getItem('yuva-ses') !== 'kapali';
export const sesAyarla = (acik) => localStorage.setItem('yuva-ses', acik ? 'acik' : 'kapali');

export async function sesiHazirla() {
  try {
    baglam = new AudioContext(); // dokunuşa kadar askıda bekler, onaySesi uyandırır
    tampon = await baglam.decodeAudioData(await (await fetch('./onay.mp3')).arrayBuffer());
  } catch { /* ses olmadan da çalışır */ }
}
export function onaySesi() {
  navigator.vibrate?.([12, 60, 18]);
  if (!sesAcik() || !tampon) return;
  baglam.resume();
  const k = baglam.createBufferSource(), g = baglam.createGain();
  k.buffer = tampon; g.gain.value = 0.7;
  k.connect(g).connect(baglam.destination);
  k.start(baglam.currentTime + 0.22);
}
