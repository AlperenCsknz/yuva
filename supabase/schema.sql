-- Yuva veritabanı. Tüm tablolar ev kimliğine bağlıdır; yetki RLS ile burada denetlenir.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

create function private.bugun() returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- ---------- Tablolar ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  color text not null default '#3E7BFA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create table public.homes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.home_members (
  home_id uuid not null references public.homes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'uye' check (role in ('sahip','uye')),
  joined_at timestamptz not null default now(),
  primary key (home_id, user_id)
);
create index on public.home_members (user_id);

-- Karışan karakterler (0/O, 1/I/L) kodda yok. 8 hane, yaklaşık 10^12 ihtimal.
create function private.kod_uret() returns text language sql volatile set search_path = ''
as $$ select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, i) % 31, 1), '')
      from (select extensions.gen_random_bytes(8) b) x, generate_series(0, 7) i $$;

create table public.home_invites (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  code text not null unique default private.kod_uret(),
  role text not null default 'uye' check (role in ('sahip','uye')),
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.home_invites (home_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  period text not null check (period in ('gunluk','haftalik','aylik')),
  -- gun: her gün, hafta: weekdays, ay: month_day, aralik: every_days, tek: start_date, gerektikce: elle eklenir
  repeat text not null check (repeat in ('gun','hafta','ay','aralik','tek','gerektikce')),
  weekdays int[] not null default '{}' check (weekdays <@ array[1,2,3,4,5,6,7]),
  month_day int not null default 1 check (month_day between 1 and 31),
  every_days int not null default 3 check (every_days between 1 and 365),
  start_date date not null default private.bugun(),
  weight int not null default 1 check (weight between 1 and 5),
  assigned_to uuid references public.profiles(id) on delete set null,
  note text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks (home_id);
create index on public.tasks (assigned_to);

-- Her dönem için ayrı kayıt. Başlık ve ağırlık kopyalanır, böylece görev değişse de geçmiş rapor bozulmaz.
create table public.task_occurrences (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null,
  period text not null check (period in ('gunluk','haftalik','aylik')),
  weight int not null default 1,
  due_date date not null,
  status text not null default 'bekliyor' check (status in ('bekliyor','tamamlandi','ertelendi','iptal')),
  assigned_to uuid references public.profiles(id) on delete set null,
  completed_by uuid references public.profiles(id) on delete set null,
  completed_at timestamptz,
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (task_id, due_date)
);
create index on public.task_occurrences (home_id, due_date);
create index on public.task_occurrences (assigned_to);
create index on public.task_occurrences (completed_by);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'gida' check (category in ('gida','temizlik','diger')),
  quantity numeric not null default 1 check (quantity > 0),
  unit text not null default 'adet',
  urgent boolean not null default false,
  bought boolean not null default false,
  bought_by uuid references public.profiles(id) on delete set null,
  bought_at timestamptz,
  added_by uuid references public.profiles(id) on delete set null,
  price numeric check (price >= 0),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.shopping_items (home_id, bought);
create index on public.shopping_items (added_by);
create index on public.shopping_items (bought_by);

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null default 'gida' check (category in ('gida','temizlik','diger')),
  quantity numeric not null default 1 check (quantity >= 0),
  unit text not null default 'adet',
  status text not null default 'yeterli' check (status in ('yeterli','azaliyor','tukendi')),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.inventory_items (home_id);
create index on public.inventory_items (updated_by);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  meal text not null check (meal in ('kahvalti','aksam')),
  prep_min int not null default 10 check (prep_min >= 0),
  cook_min int not null default 0 check (cook_min >= 0),
  difficulty text not null default 'kolay' check (difficulty in ('kolay','orta','zor')),
  servings int not null default 3 check (servings between 1 and 20),
  steps text[] not null default '{}',
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.recipes (home_id);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  quantity numeric not null default 1 check (quantity > 0),
  unit text not null default 'adet',
  sort int not null default 0
);
create index on public.recipe_ingredients (recipe_id);
create index on public.recipe_ingredients (home_id);

create table public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  home_id uuid not null references public.homes(id) on delete cascade,
  date date not null,
  meal text not null check (meal in ('kahvalti','aksam')),
  title text not null check (char_length(title) between 1 and 80),
  recipe_id uuid references public.recipes(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (home_id, date, meal)
);
create index on public.meal_plans (recipe_id);
create index on public.meal_plans (updated_by);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  home_id uuid not null references public.homes(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  title text not null default '',
  created_at timestamptz not null default now()
);
create index on public.activity_logs (home_id, created_at desc);
create index on public.activity_logs (user_id);

-- ---------- Yetki yardımcıları ----------
create function private.uye_mi(p_home uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.home_members where home_id = p_home and user_id = (select auth.uid())) $$;

create function private.sahip_mi(p_home uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.home_members where home_id = p_home and user_id = (select auth.uid()) and role = 'sahip') $$;

create function private.ayni_evde(p_user uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.home_members a join public.home_members b using (home_id)
      where a.user_id = (select auth.uid()) and b.user_id = p_user) $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.homes enable row level security;
alter table public.home_members enable row level security;
alter table public.home_invites enable row level security;
alter table public.activity_logs enable row level security;

create policy "kendisi ve ev arkadaslari gorur" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.ayni_evde(id));
create policy "kendi profilini duzenler" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "uye gorur" on public.homes for select to authenticated using (private.uye_mi(id));
create policy "sahip duzenler" on public.homes for update to authenticated using (private.sahip_mi(id)) with check (private.sahip_mi(id));

create policy "uye gorur" on public.home_members for select to authenticated using (private.uye_mi(home_id));
create policy "sahip uye cikarir" on public.home_members for delete to authenticated
  using (private.sahip_mi(home_id) and user_id <> (select auth.uid()));

create policy "sahip gorur" on public.home_invites for select to authenticated using (private.sahip_mi(home_id));
create policy "sahip olusturur" on public.home_invites for insert to authenticated with check (private.sahip_mi(home_id) and role = 'uye');
create policy "sahip iptal eder" on public.home_invites for update to authenticated using (private.sahip_mi(home_id)) with check (private.sahip_mi(home_id));

create policy "uye gorur" on public.activity_logs for select to authenticated using (private.uye_mi(home_id));

do $$ declare t text; begin
  foreach t in array array['tasks','task_occurrences','shopping_items','inventory_items','recipes','recipe_ingredients','meal_plans'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "uye gorur" on public.%I for select to authenticated using (private.uye_mi(home_id))', t);
    execute format('create policy "uye ekler" on public.%I for insert to authenticated with check (private.uye_mi(home_id))', t);
    execute format('create policy "uye degistirir" on public.%I for update to authenticated using (private.uye_mi(home_id)) with check (private.uye_mi(home_id))', t);
  end loop;
  foreach t in array array['shopping_items','inventory_items','recipe_ingredients','meal_plans'] loop
    execute format('create policy "uye siler" on public.%I for delete to authenticated using (private.uye_mi(home_id))', t);
  end loop;
end $$;
-- Köklü silme yalnızca ev sahibinde. Görevler silinmez, pasife alınır (aşağıdaki tetikleyici denetler).
create policy "sahip siler" on public.recipes for delete to authenticated using (private.sahip_mi(home_id));

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to authenticated;
grant update (display_name, color) on public.profiles to authenticated;
grant update (name) on public.homes to authenticated;
grant delete on public.home_members to authenticated;
grant insert (home_id), update (revoked_at) on public.home_invites to authenticated;
grant insert, update on public.tasks, public.task_occurrences, public.shopping_items, public.inventory_items,
  public.recipes, public.recipe_ingredients, public.meal_plans to authenticated;
grant delete on public.shopping_items, public.inventory_items, public.recipes, public.recipe_ingredients, public.meal_plans to authenticated;

-- ---------- Kayıt damgaları ----------
create function private.log(p_home uuid, p_action text, p_title text) returns void language sql security definer set search_path = ''
as $$ insert into public.activity_logs (home_id, user_id, action, title) values (p_home, (select auth.uid()), p_action, p_title) $$;

create function private.gorev_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.home_id := old.home_id;
    if new.active is distinct from old.active and not private.sahip_mi(old.home_id) then
      raise exception 'sadece_sahip' using errcode = '42501';
    end if;
  end if;
  if new.repeat = 'hafta' and new.weekdays = '{}' then raise exception 'gun_secilmedi'; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger gorev_once before insert or update on public.tasks for each row execute function private.gorev_once();

create function private.is_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.home_id := old.home_id; new.task_id := old.task_id;
  elsif not exists (select 1 from public.tasks where id = new.task_id and home_id = new.home_id) then
    raise exception 'gorev_bu_evde_degil' using errcode = '42501';
  end if;
  if new.status <> 'tamamlandi' then
    new.completed_by := null; new.completed_at := null;
  elsif tg_op = 'INSERT' or old.status <> 'tamamlandi' then
    new.completed_by := auth.uid(); new.completed_at := now();
  else
    -- Hesap silinince completed_by boşalabilmeli; başka biri adına yazılamamalı.
    new.completed_by := case when new.completed_by is null then null else old.completed_by end;
    new.completed_at := old.completed_at;
  end if;
  new.updated_at := clock_timestamp();
  if tg_op = 'UPDATE' and new.status <> old.status then
    perform private.log(new.home_id, case new.status when 'tamamlandi' then 'is_tamam' when 'ertelendi' then 'is_ertelendi'
      when 'iptal' then 'is_iptal' else 'is_geri' end, new.title);
  end if;
  return new;
end $$;
create trigger is_once before insert or update on public.task_occurrences for each row execute function private.is_once();

create function private.alisveris_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.added_by := auth.uid();
    perform private.log(new.home_id, 'liste_ekledi', new.name);
  else
    new.home_id := old.home_id;
    new.added_by := case when new.added_by is null then null else old.added_by end;
  end if;
  if not new.bought then
    new.bought_by := null; new.bought_at := null;
  elsif tg_op = 'INSERT' or not old.bought then
    new.bought_by := auth.uid(); new.bought_at := now();
    perform private.log(new.home_id, 'liste_alindi', new.name);
  else
    new.bought_by := case when new.bought_by is null then null else old.bought_by end;
    new.bought_at := old.bought_at;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger alisveris_once before insert or update on public.shopping_items for each row execute function private.alisveris_once();

create function private.stok_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.home_id := old.home_id;
    if new.status = 'tukendi' and old.status <> 'tukendi' then new.quantity := 0;
    elsif new.quantity > 0 and new.status = 'tukendi' then new.status := 'yeterli'; end if;
  end if;
  if new.quantity = 0 then new.status := 'tukendi'; end if;
  if (tg_op = 'INSERT' and new.status <> 'yeterli') or (tg_op = 'UPDATE' and new.status <> old.status) then
    perform private.log(new.home_id, 'stok_' || new.status, new.name);
  end if;
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger stok_once before insert or update on public.inventory_items for each row execute function private.stok_once();

create function private.yemek_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.home_id := old.home_id; end if;
  if tg_op = 'INSERT' or new.title <> old.title then perform private.log(new.home_id, 'yemek_plan', new.title); end if;
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger yemek_once before insert or update on public.meal_plans for each row execute function private.yemek_once();

create function private.tarif_once() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.home_id := old.home_id; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger tarif_once before insert or update on public.recipes for each row execute function private.tarif_once();

-- ---------- Tekrarlanan görevler ----------
-- Bugünden gelecek ayın sonuna kadar eksik kayıtları üretir. Tekrar çağrılması zararsızdır.
create function private.uret(p_home uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.task_occurrences (home_id, task_id, title, period, weight, assigned_to, due_date)
  select t.home_id, t.id, t.title, t.period, t.weight, t.assigned_to, d::date
  from public.tasks t
  cross join generate_series(private.bugun()::timestamp,
    date_trunc('month', private.bugun()::timestamp) + interval '2 months - 1 day', interval '1 day') d
  where t.home_id = p_home and t.active and d::date >= t.start_date
    and case t.repeat
      when 'gun' then true
      when 'hafta' then extract(isodow from d)::int = any (t.weekdays)
      when 'ay' then extract(day from d)::int = least(t.month_day,
        extract(day from date_trunc('month', d) + interval '1 month - 1 day')::int)
      when 'aralik' then (d::date - t.start_date) % t.every_days = 0
      when 'tek' then d::date = t.start_date
      else false end
  on conflict (task_id, due_date) do nothing
$$;

create function private.gorev_sonra() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    delete from public.task_occurrences where task_id = new.id and status = 'bekliyor' and due_date >= private.bugun();
    if new.active is distinct from old.active and not new.active then perform private.log(new.home_id, 'gorev_kaldirdi', new.title);
    else perform private.log(new.home_id, 'gorev_duzenledi', new.title); end if;
  elsif auth.uid() is not null then
    perform private.log(new.home_id, 'gorev_ekledi', new.title);
  end if;
  perform private.uret(new.home_id);
  return null;
end $$;
create trigger gorev_sonra after insert or update of title, period, repeat, weekdays, month_day, every_days, start_date, weight, assigned_to, active
  on public.tasks for each row when (pg_trigger_depth() = 0) execute function private.gorev_sonra();

create function public.gorevleri_uret(p_home uuid) returns void language plpgsql set search_path = '' as $$
begin
  if not private.uye_mi(p_home) then raise exception 'yetki_yok' using errcode = '42501'; end if;
  perform private.uret(p_home);
end $$;

create function public.gorev_ertele(p_id uuid, p_tarih date) returns void language plpgsql set search_path = '' as $$
declare o public.task_occurrences;
begin
  if p_tarih < private.bugun() then raise exception 'gecmis_tarih'; end if;
  update public.task_occurrences set status = 'ertelendi' where id = p_id and status = 'bekliyor' and due_date <> p_tarih returning * into o;
  if not found then raise exception 'degisti'; end if;
  insert into public.task_occurrences (home_id, task_id, title, period, weight, assigned_to, note, due_date)
  values (o.home_id, o.task_id, o.title, o.period, o.weight, o.assigned_to, o.note, p_tarih)
  on conflict (task_id, due_date) do update set status = 'bekliyor' where public.task_occurrences.status in ('ertelendi','iptal');
end $$;

create function public.stok_degistir(p_id uuid, p_fark numeric) returns void language sql set search_path = ''
as $$ update public.inventory_items set quantity = greatest(0, quantity + p_fark) where id = p_id $$;

-- Tarif ve malzemeleri birlikte yazılır; yarım kayıt kalmaz.
create function public.tarif_kaydet(p_home uuid, p_id uuid, p_tarif jsonb, p_malzemeler jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare r uuid := p_id;
begin
  if r is null then
    insert into public.recipes (home_id, name, meal, prep_min, cook_min, difficulty, servings, steps)
    values (p_home, p_tarif->>'name', p_tarif->>'meal', (p_tarif->>'prep_min')::int, (p_tarif->>'cook_min')::int,
      p_tarif->>'difficulty', (p_tarif->>'servings')::int, array(select jsonb_array_elements_text(p_tarif->'steps'))) returning id into r;
  else
    update public.recipes set name = p_tarif->>'name', meal = p_tarif->>'meal', prep_min = (p_tarif->>'prep_min')::int,
      cook_min = (p_tarif->>'cook_min')::int, difficulty = p_tarif->>'difficulty', servings = (p_tarif->>'servings')::int,
      steps = array(select jsonb_array_elements_text(p_tarif->'steps')) where id = r and home_id = p_home;
    if not found then raise exception 'degisti'; end if;
    delete from public.recipe_ingredients where recipe_id = r;
  end if;
  insert into public.recipe_ingredients (home_id, recipe_id, name, quantity, unit, sort)
  select p_home, r, m->>'name', (m->>'quantity')::numeric, m->>'unit', n::int
  from jsonb_array_elements(p_malzemeler) with ordinality x(m, n);
  return r;
end $$;

-- ---------- Eve katılma ----------
create function private.eve_katil(p_kod text) returns uuid language plpgsql security definer set search_path = '' as $$
declare d public.home_invites; ben uuid := auth.uid();
begin
  if ben is null then raise exception 'giris_gerekli' using errcode = '42501'; end if;
  select * into d from public.home_invites
    where code = upper(trim(p_kod)) and revoked_at is null and expires_at > now() for update;
  if not found then raise exception 'kod_gecersiz'; end if;
  if exists (select 1 from public.home_members where home_id = d.home_id and user_id = ben) then return d.home_id; end if;
  insert into public.home_members (home_id, user_id, role) values (d.home_id, ben, d.role);
  if d.role = 'sahip' then update public.home_invites set revoked_at = now() where id = d.id; end if;
  perform private.log(d.home_id, 'eve_katildi', '');
  return d.home_id;
end $$;
create function public.eve_katil(p_kod text) returns uuid language sql set search_path = '' as $$ select private.eve_katil(p_kod) $$;

-- ---------- Anlık haberleşme ----------
-- Veri değil, yalnızca "şu tablo değişti" bilgisi evin özel kanalına gider; istemci RLS altında yeniden okur.
create function private.duyur() returns trigger language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  for h in execute format('select distinct %I from degisen', tg_argv[0]) loop
    perform realtime.send(jsonb_build_object('tablo', tg_table_name), 'degisti', 'ev:' || h, true);
  end loop;
  return null;
end $$;
do $$ declare t text; k text; begin
  foreach t in array array['homes','home_members','tasks','task_occurrences','shopping_items','inventory_items','recipes','meal_plans','activity_logs'] loop
    k := case when t = 'homes' then 'id' else 'home_id' end;
    execute format('create trigger duyur_i after insert on public.%I referencing new table as degisen for each statement execute function private.duyur(%L)', t, k);
    execute format('create trigger duyur_u after update on public.%I referencing new table as degisen for each statement execute function private.duyur(%L)', t, k);
    execute format('create trigger duyur_d after delete on public.%I referencing old table as degisen for each statement execute function private.duyur(%L)', t, k);
  end loop;
end $$;
create function private.profil_duyur() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{"tablo":"home_members"}'::jsonb, 'degisti', 'ev:' || home_id, true) from public.home_members where user_id = new.id;
  return null;
end $$;
create trigger profil_duyur after update on public.profiles for each row execute function private.profil_duyur();

create policy "ev uyesi kendi kanalini dinler" on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) in (select 'ev:' || home_id from public.home_members where user_id = (select auth.uid())));

-- ---------- Yeni ev şablonu ----------
create function private.ev_kur() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; rid uuid;
begin
  insert into public.home_invites (home_id, role) values (new.id, 'sahip'), (new.id, 'uye');
  insert into public.tasks (home_id, title, period, repeat, weekdays, month_day, weight) values
    (new.id,'Mutfağı toparla','gunluk','gun','{}',1,1), (new.id,'Bulaşıkları yerleştir','gunluk','gun','{}',1,1),
    (new.id,'Tezgâhı sil','gunluk','gun','{}',1,1), (new.id,'Çöpleri kontrol et','gunluk','gun','{}',1,1),
    (new.id,'Evi süpür','gunluk','gun','{}',1,1), (new.id,'Dağınıklığı toparla','gunluk','gun','{}',1,1),
    (new.id,'Çamaşır kontrolü','gunluk','gun','{}',1,1),
    (new.id,'Toz al','haftalik','hafta','{2,6}',1,2), (new.id,'Yerleri sil','haftalik','hafta','{3,7}',1,2),
    (new.id,'Banyoyu temizle','haftalik','hafta','{6}',1,2), (new.id,'Tuvaleti temizle','haftalik','hafta','{3,7}',1,2),
    (new.id,'Çarşafları değiştir','haftalik','hafta','{1}',1,2), (new.id,'Havluları değiştir','haftalik','hafta','{1}',1,2),
    (new.id,'Buzdolabını kontrol et','haftalik','hafta','{5}',1,2), (new.id,'Balkonu temizle','haftalik','hafta','{7}',1,2),
    (new.id,'Çamaşır yıka','haftalik','gerektikce','{}',1,2),
    (new.id,'Camları sil','aylik','ay','{}',5,3), (new.id,'Dolap içlerini temizle','aylik','ay','{}',10,3),
    (new.id,'Buzdolabını detaylı temizle','aylik','ay','{}',15,3), (new.id,'Fırını temizle','aylik','ay','{}',20,3),
    (new.id,'Mutfak dolaplarını sil','aylik','ay','{}',25,3), (new.id,'Perdeleri yıka','aylik','gerektikce','{}',1,3),
    (new.id,'Koltukları detaylı temizle','aylik','gerektikce','{}',1,3);
  for r in select * from private.tarif_sablonu loop
    insert into public.recipes (home_id, name, meal, prep_min, cook_min, difficulty, servings, steps)
      values (new.id, r.name, r.meal, r.prep_min, r.cook_min, r.difficulty, r.servings, r.steps) returning id into rid;
    -- malzeme biçimi: "ad:miktar:birim"
    insert into public.recipe_ingredients (home_id, recipe_id, name, quantity, unit, sort)
      select new.id, rid, split_part(m, ':', 1), split_part(m, ':', 2)::numeric, split_part(m, ':', 3), n::int
      from unnest(r.malzemeler) with ordinality x(m, n);
  end loop;
  return null;
end $$;

create table private.tarif_sablonu (
  name text primary key, meal text, prep_min int, cook_min int, difficulty text, servings int, malzemeler text[], steps text[]
);
insert into private.tarif_sablonu values
('Menemen','kahvalti',10,15,'kolay',3,'{"Yumurta:4:adet","Domates:4:adet","Biber:3:adet","Sıvı yağ:2:yemek kaşığı"}','{"Biberleri ince doğra, yağda 4-5 dakika kavur.","Rendelenmiş domatesi ekle, suyunu çekene kadar pişir.","Yumurtaları kır, hafifçe karıştır.","Tuzunu ekle, yumurta istediğin kıvama gelince ocaktan al."}'),
('Peynirli omlet','kahvalti',5,8,'kolay',2,'{"Yumurta:4:adet","Peynir:80:gr","Süt:50:ml","Tereyağı:15:gr"}','{"Yumurta, süt ve bir tutam tuzu çırp.","Tereyağını orta ateşte erit, karışımı dök.","Kenarlar toplanınca peyniri serp, ikiye katla.","İki dakika daha pişir."}'),
('Patatesli omlet','kahvalti',10,20,'kolay',3,'{"Yumurta:5:adet","Patates:3:adet","Soğan:1:adet","Sıvı yağ:3:yemek kaşığı"}','{"Patatesleri küçük küp doğra, yağda yumuşayana kadar kızart.","Doğranmış soğanı ekle, 3 dakika çevir.","Çırpılmış yumurtayı üzerine dök.","Kapağı kapat, kısık ateşte iki tarafını da pişir."}'),
('Peynirli tost','kahvalti',5,6,'kolay',3,'{"Ekmek:6:dilim","Kaşar peyniri:150:gr","Tereyağı:20:gr"}','{"Ekmeklerin arasına peyniri yerleştir.","Dış yüzlerine ince tereyağı sür.","Tost makinesinde ya da tavada iki yüzünü kızart."}'),
('Haşlanmış yumurta tabağı','kahvalti',5,9,'kolay',3,'{"Yumurta:6:adet","Peynir:150:gr","Zeytin:100:gr","Domates:2:adet","Salatalık:2:adet"}','{"Yumurtaları kaynar suya bırak; 7 dakika rafadan, 9 dakika katı olur.","Soğuk suya al, soy.","Peynir, zeytin ve doğranmış sebzelerle tabağa diz."}'),
('Pankek','kahvalti',10,15,'kolay',3,'{"Un:200:gr","Süt:250:ml","Yumurta:2:adet","Şeker:2:yemek kaşığı","Kabartma tozu:1:paket"}','{"Yumurta ve şekeri çırp, sütü ekle.","Un ve kabartma tozunu eleyerek kat, pürüzsüz olana kadar karıştır.","Kısık ateşte, hafif yağlanmış tavaya kepçeyle dök.","Üstü göz göz olunca çevir, bir dakika daha pişir."}'),
('Çılbır','kahvalti',10,8,'orta',2,'{"Yumurta:4:adet","Yoğurt:300:gr","Tereyağı:30:gr","Sarımsak:1:diş","Pul biber:1:tatlı kaşığı"}','{"Yoğurdu ezilmiş sarımsakla karıştır, oda sıcaklığına getir.","Sirke eklenmiş kaynar suda yumurtaları 3 dakika poşe et.","Yoğurdu tabağa yay, yumurtaları üzerine al.","Tereyağında pul biberi köpürt, üzerine gezdir."}'),
('Sucuklu yumurta','kahvalti',3,8,'kolay',2,'{"Yumurta:4:adet","Sucuk:100:gr"}','{"Sucuğu dilimle, yağsız tavada iki yüzünü çevir.","Yumurtaları üzerine kır.","Kapağı kapat, beyazı pişince al."}'),
('Simit ve peynir tabağı','kahvalti',5,0,'kolay',3,'{"Simit:3:adet","Peynir:150:gr","Domates:2:adet","Zeytin:100:gr"}','{"Simitleri dilimle.","Peynir, zeytin ve domatesle tabağa diz."}'),
('Yumurtalı ekmek','kahvalti',5,10,'kolay',3,'{"Ekmek:8:dilim","Yumurta:3:adet","Süt:100:ml","Sıvı yağ:3:yemek kaşığı"}','{"Yumurta, süt ve tuzu çırp.","Ekmekleri karışıma batır, iki yüzünü de ıslat.","Kızgın yağda altın rengi olana kadar kızart."}'),
('Peynirli gözleme','kahvalti',25,15,'orta',3,'{"Un:400:gr","Peynir:200:gr","Maydanoz:0.5:demet","Tereyağı:30:gr"}','{"Un, su ve tuzla yumuşak bir hamur yoğur, 15 dakika dinlendir.","Bezelere ayır, ince aç.","Yarısına peynir ve maydanozu yay, kapat.","Yağsız tavada iki yüzünü pişir, sıcakken tereyağı sür."}'),
('Yulaf lapası','kahvalti',2,8,'kolay',2,'{"Yulaf:100:gr","Süt:400:ml","Muz:1:adet","Bal:1:yemek kaşığı"}','{"Yulafı sütle kısık ateşte koyulaşana kadar karıştır.","Kâseye al, dilimlenmiş muz ve balla servis et."}'),
('Mercimek çorbası','aksam',10,30,'kolay',4,'{"Kırmızı mercimek:200:gr","Soğan:1:adet","Havuç:1:adet","Patates:1:adet","Tereyağı:20:gr","Un:1:yemek kaşığı"}','{"Doğranmış soğanı tereyağında kavur, unu ekleyip çevir.","Havuç, patates ve yıkanmış mercimeği ekle.","1,5 litre sıcak su koy, sebzeler yumuşayana kadar pişir.","Blenderdan geçir, tuzunu ayarla."}'),
('Tavuklu pilav','aksam',15,35,'orta',4,'{"Pirinç:300:gr","Tavuk göğsü:400:gr","Tereyağı:40:gr","Nohut:150:gr"}','{"Tavuğu haşla, suyunu ayır, etini didikle.","Pirinci yıka, süz; tereyağında 3 dakika kavur.","Haşlanmış nohutu ve 450 ml sıcak tavuk suyunu ekle.","Kısık ateşte suyunu çekene kadar pişir, 10 dakika demle.","Tavukla servis et."}'),
('Kuru fasulye','aksam',15,75,'orta',4,'{"Kuru fasulye:400:gr","Soğan:1:adet","Salça:1:yemek kaşığı","Biber:2:adet","Sıvı yağ:4:yemek kaşığı"}','{"Fasulyeyi akşamdan suda beklet.","Soğan ve biberi yağda kavur, salçayı ekle.","Süzülmüş fasulyeyi ve üzerini üç parmak geçecek kadar sıcak su ekle.","Fasulye yumuşayana kadar kısık ateşte pişir, tuzunu en son ekle."}'),
('Domatesli makarna','aksam',10,15,'kolay',3,'{"Makarna:400:gr","Domates:4:adet","Sarımsak:2:diş","Zeytinyağı:3:yemek kaşığı"}','{"Makarnayı tuzlu suda haşla.","Sarımsağı zeytinyağında 30 saniye çevir, rendelenmiş domatesi ekle.","Sos koyulaşınca makarnayı ekle, iki dakika birlikte çevir."}'),
('Fırında tavuk','aksam',15,50,'kolay',4,'{"Tavuk but:1000:gr","Patates:4:adet","Yoğurt:2:yemek kaşığı","Salça:1:yemek kaşığı","Sarımsak:3:diş"}','{"Yoğurt, salça, ezilmiş sarımsak ve baharatı karıştır, tavuğa sür.","Dilimlenmiş patatesi tepsiye yay, tavukları üzerine koy.","200 derecede 50 dakika pişir. Tavuğun içi 74 dereceye ulaşmalı, suyu berrak akmalı."}'),
('Fırında mücver','aksam',15,35,'kolay',4,'{"Kabak:3:adet","Yumurta:3:adet","Un:120:gr","Peynir:100:gr","Dereotu:0.5:demet"}','{"Kabağı rendele, suyunu iyice sık.","Diğer malzemelerle karıştır.","Yağlı kâğıt serili tepsiye yay, 190 derecede üstü kızarana kadar pişir."}'),
('Köfte ve patates','aksam',20,25,'orta',4,'{"Kıyma:500:gr","Soğan:1:adet","Yumurta:1:adet","Galeta unu:60:gr","Patates:4:adet"}','{"Kıyma, rendelenmiş soğan, yumurta ve galeta ununu 5 dakika yoğur.","Şekil ver, 15 dakika dolapta dinlendir.","Patatesleri fırında ya da tavada pişir.","Köfteleri orta ateşte, içinde pembelik kalmayana kadar pişir."}'),
('Yayla çorbası','aksam',10,25,'orta',4,'{"Yoğurt:400:gr","Pirinç:80:gr","Yumurta:1:adet","Un:2:yemek kaşığı","Tereyağı:25:gr","Nane:1:tatlı kaşığı"}','{"Pirinci 1 litre suda yumuşayana kadar haşla.","Yoğurt, yumurta ve unu pürüzsüz çırp, sıcak sudan azar azar ekleyip ılıştır.","Tencereye yavaşça ekle, kaynayana kadar karıştır.","Tereyağında naneyi köpürt, üzerine gezdir."}'),
('Zeytinyağlı taze fasulye','aksam',20,40,'kolay',4,'{"Taze fasulye:750:gr","Domates:3:adet","Soğan:1:adet","Zeytinyağı:5:yemek kaşığı"}','{"Soğanı zeytinyağında çevir.","Ayıklanmış fasulye ve doğranmış domatesi ekle.","Bir tatlı kaşığı şeker ve yarım bardak su koy, kısık ateşte yumuşat.","Soğuyunca servis et."}'),
('Bulgur pilavı','aksam',10,20,'kolay',4,'{"Bulgur:300:gr","Soğan:1:adet","Domates:2:adet","Biber:2:adet","Sıvı yağ:3:yemek kaşığı"}','{"Soğan ve biberi yağda kavur, domatesi ekle.","Bulguru ekleyip iki dakika çevir.","600 ml sıcak su ve tuz ekle, suyunu çekene kadar pişir, demle."}'),
('Karnıyarık','aksam',25,45,'zor',4,'{"Patlıcan:4:adet","Kıyma:300:gr","Soğan:1:adet","Domates:2:adet","Biber:2:adet","Sıvı yağ:6:yemek kaşığı"}','{"Patlıcanları alacalı soy, kızart ya da fırınla.","Soğan ve kıymayı kavur, domatesin birini ekle.","Patlıcanları yar, harcı doldur, üzerine domates ve biber koy.","Yarım bardak suyla 180 derecede 25 dakika pişir."}'),
('Tavuk sote','aksam',10,25,'kolay',3,'{"Tavuk göğsü:500:gr","Biber:3:adet","Domates:2:adet","Soğan:1:adet","Sıvı yağ:3:yemek kaşığı"}','{"Kuşbaşı tavuğu yüksek ateşte suyunu çekene kadar çevir.","Soğan ve biberi ekle, 5 dakika kavur.","Domatesi ekle, kısık ateşte 10 dakika pişir."}'),
('Yoğurtlu kabak','aksam',10,20,'kolay',3,'{"Kabak:4:adet","Yoğurt:400:gr","Sarımsak:2:diş","Zeytinyağı:3:yemek kaşığı"}','{"Kabakları dilimle, zeytinyağında ya da fırında yumuşat.","Sarımsaklı yoğurdu üzerine yay.","Nane ve pul biber serp."}'),
('Ton balıklı salata','aksam',12,0,'kolay',2,'{"Ton balığı:160:gr","Marul:1:adet","Domates:2:adet","Mısır:100:gr","Zeytinyağı:2:yemek kaşığı"}','{"Marul ve domatesi doğra.","Süzülmüş ton balığı ve mısırı ekle.","Zeytinyağı ve limonla karıştır."}');
create trigger ev_kur after insert on public.homes for each row execute function private.ev_kur();

-- Fonksiyonlar varsayılan olarak herkese açık gelir; kapatıp yalnızca gerekeni ver.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.gorevleri_uret(uuid), public.gorev_ertele(uuid, date), public.stok_degistir(uuid, numeric),
  public.tarif_kaydet(uuid, uuid, jsonb, jsonb), public.eve_katil(text) to authenticated;
grant execute on function private.bugun(), private.kod_uret(), private.uye_mi(uuid), private.sahip_mi(uuid), private.ayni_evde(uuid),
  private.uret(uuid), private.eve_katil(text) to authenticated;
