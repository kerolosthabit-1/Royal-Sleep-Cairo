-- ============================================================
-- Royal Sleep - UPGRADE 2: Security + Audit + Reviews + Notifications
-- شغّل الملف ده كامل في Supabase SQL Editor مرة واحدة
-- بعد ما تكون شغّلت supabase-setup.sql ( including section 9 )
-- ============================================================

-- ------------------------------------------------------------
-- 1) Admin allow-list: فقط الإيميلات الموجودة هنا هي أدمن
--    لو الجدول فاضي، السلوك القديم شغال (أي مسجّل دخول أدمن)
--    بمجرد ما تضيف إيميلك، الباقي يتقفل تلقائياً
-- ------------------------------------------------------------
create table if not exists public.admin_allowlist (
  email text primary key,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.admin_allowlist enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when not exists (select 1 from public.admin_allowlist) then true
    else exists (
      select 1 from public.admin_allowlist a
      where lower(a.email) = lower(coalesce(auth.email(), auth.jwt()->>'email', ''))
    )
  end;
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "Admin read allowlist" on public.admin_allowlist;
create policy "Admin read allowlist" on public.admin_allowlist
  for select using (public.is_admin());

-- مثال لإضافة أدمن (بدّل بالإيميل الحقيقي):
-- insert into public.admin_allowlist (email, note) values ('admin@royalsleepmattress.com', 'الأدمن الرئيسي') on conflict do nothing;

-- إضافة/حذف إيميل أدمن من داخل لوحة التحكم (بدون فتح SQL Editor)
create or replace function public.add_admin_email(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email'; end if;
  insert into public.admin_allowlist (email, note)
  values (v_email, 'مضاف من لوحة التحكم')
  on conflict (email) do nothing;
  return true;
end;
$$;
revoke all on function public.add_admin_email(text) from public;
grant execute on function public.add_admin_email(text) to authenticated;

create or replace function public.remove_admin_email(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  if (select count(*) from public.admin_allowlist) <= 1 then raise exception 'cannot_remove_last_admin'; end if;
  delete from public.admin_allowlist where lower(email) = lower(trim(coalesce(p_email, '')));
  return true;
end;
$$;
revoke all on function public.remove_admin_email(text) from public;
grant execute on function public.remove_admin_email(text) to authenticated;

-- ------------------------------------------------------------
-- 2) استبدال سياسات الأدمن بفحص الـ allow-list
-- ------------------------------------------------------------
drop policy if exists "Admin manage settings" on public.site_settings;
create policy "Admin manage settings" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin read all products" on public.products;
create policy "Admin read all products" on public.products
  for select using (public.is_admin());

drop policy if exists "Admin insert products" on public.products;
create policy "Admin insert products" on public.products
  for insert with check (public.is_admin());

drop policy if exists "Admin update products" on public.products;
create policy "Admin update products" on public.products
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin delete products" on public.products;
create policy "Admin delete products" on public.products
  for delete using (public.is_admin());

drop policy if exists "Admin read orders" on public.orders;
create policy "Admin read orders" on public.orders
  for select using (public.is_admin());

drop policy if exists "Admin update orders" on public.orders;
create policy "Admin update orders" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admin delete orders" on public.orders;
create policy "Admin delete orders" on public.orders
  for delete using (public.is_admin());

-- ------------------------------------------------------------
-- 3) حقول جديدة: إيميل العميل + رابط الموقع + توكن تتبع عشوائي
-- ------------------------------------------------------------
alter table public.orders add column if not exists customer_email text not null default '';
alter table public.orders add column if not exists tracking_token text;
alter table public.site_settings add column if not exists site_url text not null default '';

update public.orders
set tracking_token = replace(gen_random_uuid()::text, '-', '')
where tracking_token is null or tracking_token = '';
create unique index if not exists orders_tracking_token_uidx on public.orders (tracking_token);

-- دالة تتبع بالتوكن (أقوى من رقم الهاتف): العميل اللي معه الرابط يشوف طلبه بس
create or replace function public.track_order_token(p_token text)
returns table (
  id uuid,
  order_code text,
  tracking_token text,
  customer_name text,
  city text,
  address text,
  items jsonb,
  total numeric,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  shipping_company text,
  tracking_number text,
  estimated_delivery date,
  status_note text
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select o.id, o.order_code, o.tracking_token, o.customer_name, o.city, o.address, o.items,
         o.total, o.status, o.created_at, o.updated_at, o.shipping_company, o.tracking_number,
         o.estimated_delivery, o.status_note
  from public.orders o
  where lower(coalesce(o.tracking_token, '')) = lower(trim(coalesce(p_token, '')))
  limit 1;
$$;
revoke all on function public.track_order_token(text) from public;
grant execute on function public.track_order_token(text) to anon, authenticated;

-- ------------------------------------------------------------
-- 4) حماية من الطلبات الوهمية + ملء التوكن تلقائياً
-- ------------------------------------------------------------
create or replace function public.guard_order_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status <> 'new' then
    raise exception 'invalid_order_status' using hint = 'status must be new';
  end if;
  if new.tracking_token is null or new.tracking_token = '' then
    new.tracking_token := replace(gen_random_uuid()::text, '-', '');
  end if;
  if (select count(*) from public.orders
      where phone = new.phone and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'too_many_orders' using hint = 'حاول مرة أخرى بعد قليل';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_order_insert on public.orders;
create trigger trg_guard_order_insert before insert on public.orders
for each row execute function public.guard_order_insert();

-- ------------------------------------------------------------
-- 5) سجل التغييرات (Audit Log)
-- ------------------------------------------------------------
create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor text not null default '',
  action text not null,
  table_name text not null,
  record_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_audit_log enable row level security;
drop policy if exists "Admin read audit log" on public.admin_audit_log;
create policy "Admin read audit log" on public.admin_audit_log
  for select using (public.is_admin());

create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor text := coalesce(auth.email(), auth.jwt()->>'email', 'system');
  v_id text;
begin
  if tg_op = 'DELETE' then v_id := old.id::text; else v_id := new.id::text; end if;
  insert into public.admin_audit_log (actor, action, table_name, record_id, details)
  values (
    v_actor,
    tg_op,
    tg_table_name,
    v_id,
    jsonb_build_object(
      'old', case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end,
      'new', case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end
    )
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_products on public.products;
create trigger trg_audit_products after insert or update or delete on public.products
for each row execute function public.log_admin_change();

drop trigger if exists trg_audit_settings on public.site_settings;
create trigger trg_audit_settings after insert or update or delete on public.site_settings
for each row execute function public.log_admin_change();

drop trigger if exists trg_audit_orders on public.orders;
create trigger trg_audit_orders after update or delete on public.orders
for each row execute function public.log_admin_change();

-- ------------------------------------------------------------
-- 6) تقييمات العملاء (معلّقة لحد ما الأدمن يوافق)
-- ------------------------------------------------------------
create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_name text not null,
  rating int not null check (rating between 1 and 5),
  title text not null default '',
  body text not null,
  status text not null default 'pending', -- pending | approved | rejected
  admin_note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.product_reviews enable row level security;

drop policy if exists "Public read approved reviews" on public.product_reviews;
create policy "Public read approved reviews" on public.product_reviews
  for select using (status = 'approved');

drop policy if exists "Public submit reviews" on public.product_reviews;
create policy "Public submit reviews" on public.product_reviews
  for insert with check (
    status = 'pending'
    and rating between 1 and 5
    and char_length(customer_name) between 2 and 80
    and char_length(body) between 5 and 1000
    and char_length(title) <= 120
  );

drop policy if exists "Admin read reviews" on public.product_reviews;
create policy "Admin read reviews" on public.product_reviews
  for select using (public.is_admin());
drop policy if exists "Admin update reviews" on public.product_reviews;
create policy "Admin update reviews" on public.product_reviews
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "Admin delete reviews" on public.product_reviews;
create policy "Admin delete reviews" on public.product_reviews
  for delete using (public.is_admin());

-- ------------------------------------------------------------
-- 7) طابور التنبيهات: بيتولد تلقائياً لما حالة الطلب تتغير
-- ------------------------------------------------------------
create table if not exists public.order_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  channel text not null check (channel in ('whatsapp','email')),
  recipient text not null,
  message text not null,
  status text not null default 'pending', -- pending | sent | failed
  error text not null default '',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.order_notifications enable row level security;
drop policy if exists "Admin read notifications" on public.order_notifications;
create policy "Admin read notifications" on public.order_notifications
  for select using (public.is_admin());
drop policy if exists "Admin update notifications" on public.order_notifications;
create policy "Admin update notifications" on public.order_notifications
  for update using (public.is_admin()) with check (public.is_admin());

create or replace function public.queue_order_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_site_url text := '';
  v_code text;
  v_ref text;
  v_title text;
  v_msg text;
begin
  if old.status is distinct from new.status then
    select coalesce(site_url, '') into v_site_url from public.site_settings where id = 1;
    v_code := upper(left(replace(new.id::text, '-', ''), 8));
    v_ref := coalesce(nullif(new.tracking_token, ''), v_code);
    v_title := case new.status
      when 'new' then 'استلمنا طلبك'
      when 'confirmed' then 'تم تأكيد طلبك وجاري تجهيزه'
      when 'shipped' then 'تم شحن طلبك'
      when 'delivered' then 'تم تسليم طلبك'
      when 'cancelled' then 'تم إلغاء طلبك'
      else 'تم تحديث حالة طلبك' end;
    v_msg := 'رويال سليب: ' || v_title || '. رقم الطلب ' || v_code || '.';
    if coalesce(v_site_url, '') <> '' then
      v_msg := v_msg || ' تتبع طلبك: ' || v_site_url || '?track=' || v_ref;
    end if;

    insert into public.order_notifications (order_id, channel, recipient, message)
    values (new.id, 'whatsapp', new.phone, v_msg);

    if coalesce(new.customer_email, '') <> '' then
      insert into public.order_notifications (order_id, channel, recipient, message)
      values (new.id, 'email', new.customer_email, v_msg);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_queue_order_notifications on public.orders;
create trigger trg_queue_order_notifications after update of status on public.orders
for each row when (old.status is distinct from new.status)
execute function public.queue_order_notifications();

create or replace function public.mark_notification_sent(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  update public.order_notifications set status = 'sent', sent_at = now() where id = p_id;
  return true;
end;
$$;
revoke all on function public.mark_notification_sent(uuid) from public;
grant execute on function public.mark_notification_sent(uuid) to authenticated;

-- ------------------------------------------------------------
-- 8) ملاحظات
-- ------------------------------------------------------------
-- ملاحظة: لو عايز الإشعارات تتبعت تلقائياً لازم تنشّر Edge Function:
--   supabase/functions/send-order-notifications/index.ts
-- وتضيف Secrets: SUPABASE_SERVICE_ROLE_KEY (جاهزة في البيئة)،
--   WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, RESEND_API_KEY, RESEND_FROM
-- لو ما عملتش كده، التنبيهات هتتولد في الجدول وترسلها بضغطة واتساب من الأدمن.
