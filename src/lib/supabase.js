import { createClient } from '@supabase/supabase-js';

// Bu anahtar herkese açık olmak üzere tasarlanmıştır; veriyi veritabanındaki RLS kuralları korur.
const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://ssbxnemqdwguydonxbvp.supabase.co';
const ANAHTAR = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_cE1N7_Xxx0fmZ5KroSG7Fw_LmKTbSOB';

export const sb = createClient(URL, ANAHTAR);

const eposta = (kullanici) => `${kullanici}@yuva.invalid`;

const HATALAR = {
  sifre_kisa: 'Şifre en az 6 karakter olmalı.',
  bilgi_eksik: 'Kullanıcı adında küçük harf, rakam, nokta ve alt çizgi kullanılabilir.',
  kod_gecersiz: 'Bu ev kodu geçerli değil. Ev sahibinden yeni kod iste.',
  kullanici_dolu: 'Bu kullanıcı adı alınmış. Başka bir tane dene.',
  yetki_yok: 'Bunu yalnızca ev sahibi yapabilir.',
};
export const hataMetni = (kod) => HATALAR[kod] ?? 'Bağlantı kurulamadı. İnterneti kontrol edip yeniden dene.';

export async function girisYap(kullanici, sifre) {
  const { error } = await sb.auth.signInWithPassword({ email: eposta(kullanici), password: sifre });
  if (!error) return;
  throw new Error(error.code === 'invalid_credentials' ? 'Kullanıcı adı veya şifre eşleşmedi.' : hataMetni());
}

async function kayitServisi(govde) {
  const { data: { session } } = await sb.auth.getSession();
  let yanit;
  try {
    yanit = await fetch(`${URL}/functions/v1/kayit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: ANAHTAR, ...(session && { Authorization: `Bearer ${session.access_token}` }) },
      body: JSON.stringify(govde),
    });
  } catch { throw new Error(hataMetni()); }
  if (!yanit.ok) throw new Error(hataMetni((await yanit.json().catch(() => ({}))).hata));
}
export const kullaniciOlustur = (bilgi) => kayitServisi(bilgi);
export const uyeSifresiYenile = (uye, sifre) => kayitServisi({ islem: 'sifre-yenile', uye, sifre });

export async function eveKatil(kod) {
  const { error } = await sb.rpc('eve_katil', { p_kod: kod });
  if (error) throw new Error(hataMetni(error.message));
}
