// Kullanıcı oluşturma ve şifre yenileme. E-posta gerekmez; kayıt için geçerli ev kodu şarttır.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
};
const yanit = (govde: unknown, status = 200) =>
  new Response(JSON.stringify(govde), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const g = await req.json().catch(() => ({}));
  const sifre = String(g.sifre ?? "");
  if (sifre.length < 6 || sifre.length > 72) return yanit({ hata: "sifre_kisa" }, 400);

  if (g.islem === "sifre-yenile") {
    // Yalnızca ev sahibi, kendi evindeki bir üyenin şifresini yeniler.
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return yanit({ hata: "yetki_yok" }, 401);
    const { data: ev } = await admin.from("home_members").select("home_id").eq("user_id", user.id).eq("role", "sahip");
    const { data: uye } = await admin.from("home_members").select("user_id").eq("user_id", String(g.uye)).eq("role", "uye")
      .in("home_id", (ev ?? []).map((e) => e.home_id));
    if (!uye?.length) return yanit({ hata: "yetki_yok" }, 403);
    const { error } = await admin.auth.admin.updateUserById(uye[0].user_id, { password: sifre });
    return error ? yanit({ hata: "olmadi" }, 500) : yanit({ tamam: true });
  }

  const kullanici = String(g.kullanici ?? "");
  const ad = String(g.ad ?? "").trim();
  const renk = String(g.renk ?? "");
  if (!/^[a-z0-9._]{3,20}$/.test(kullanici) || !ad || ad.length > 40 || !/^#[0-9A-Fa-f]{6}$/.test(renk)) {
    return yanit({ hata: "bilgi_eksik" }, 400);
  }
  const { data: davet } = await admin.from("home_invites").select("id").eq("code", String(g.kod ?? "").trim().toUpperCase())
    .is("revoked_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!davet) return yanit({ hata: "kod_gecersiz" }, 400);

  const { data, error } = await admin.auth.admin.createUser({
    email: `${kullanici}@yuva.invalid`, password: sifre, email_confirm: true,
  });
  if (error) {
    const dolu = error.code === "email_exists";
    if (!dolu) console.error("createUser", error.code, error.message);
    return yanit({ hata: dolu ? "kullanici_dolu" : "olmadi" }, dolu ? 409 : 500);
  }
  const p = await admin.from("profiles").insert({ id: data.user.id, username: kullanici, display_name: ad, color: renk });
  if (p.error) {
    console.error("profil", p.error.message);
    await admin.auth.admin.deleteUser(data.user.id);
    return yanit({ hata: "olmadi" }, 500);
  }
  return yanit({ tamam: true });
});
