-- ============================================
-- Royal Sleep - Supabase Setup
-- شغّل هذا الملف في Supabase SQL Editor مرة واحدة
-- ============================================

-- 1) جدول إعدادات الموقع (صف واحد)
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  brand_name text not null default 'رويال سليب',
  phone_display text not null default '01000000000',
  phone_tel text not null default '01000000000',
  whatsapp_inquiry text not null default '201000000000',
  whatsapp_display text not null default '01000000000',
  email text not null default 'info@royalsleepmattress.com',
  address text not null default 'مصر',
  hero_title text not null default 'نومٌ يليق بالملوك',
  hero_subtitle text not null default 'مراتب طبية بخامات مستوردة وتصميم مدروس يمنح جسدك الدعم الذي يستحقه، كل ليلة.',
  announcement_text text not null default 'شحن مجاني على المراتب',
  warranty_text text not null default 'ضمان 10 سنوات',
  currency text not null default 'ج.م',
  facebook_url text default '',
  instagram_url text default '',
  tiktok_url text default '',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1)
on conflict (id) do nothing;

-- 2) جدول المنتجات
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'connected', -- connected | pocket | medical | pillows | bedding
  category_label text not null default 'سوست متصلة',
  tagline text not null default '',
  price numeric(10,2) not null default 0,
  old_price numeric(10,2), -- لو فيه عرض ضع السعر القديم هنا
  sizes text[] not null default '{}',
  badge text not null default '',
  image_url text not null default '',
  gallery jsonb not null default '[]'::jsonb,
  video_url text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);



-- 2b) Migration (لو الجدول موجود بالفعل) شغّل دول مرة واحدة:
alter table public.products add column if not exists gallery jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists video_url text not null default '';
-- 3) جدول الطلبات
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  city text not null,
  address text not null,
  notes text,
  items jsonb not null default '[]',
  total numeric(10,2) not null default 0,
  status text not null default 'new', -- new | confirmed | shipped | delivered | cancelled
  order_code text, -- 8-char public tracking code
  shipping_company text not null default '',
  tracking_number text not null default '',
  estimated_delivery date,
  status_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4) تفعيل RLS
alter table public.site_settings enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- 5) Policies: القراءة للجميع (الموقع العام)
drop policy if exists "Public read settings" on public.site_settings;
create policy "Public read settings" on public.site_settings
  for select using (true);

drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products
  for select using (is_active = true);

-- العملاء يقدروا ينشئوا طلب (checkout)
-- مع التحقق من البيانات: الزائر لا يقدر يحدد حالة غير "new" ولا يرسل بيانات فارغة/ضخمة
drop policy if exists "Public create orders" on public.orders;
create policy "Public create orders" on public.orders
  for insert with check (
    status = 'new'
    and char_length(customer_name) between 2 and 100
    and char_length(phone) between 8 and 25
    and char_length(city) between 2 and 60
    and char_length(address) between 5 and 500
    and coalesce(char_length(notes), 0) <= 1000
    and total >= 0
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) between 1 and 50
  );

-- 6) Policies: الأدمن (المستخدم المسجل دخول) يتحكم في كل شيء
drop policy if exists "Admin manage settings" on public.site_settings;
create policy "Admin manage settings" on public.site_settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Admin read all products" on public.products;
create policy "Admin read all products" on public.products
  for select using (auth.role() = 'authenticated');

drop policy if exists "Admin insert products" on public.products;
create policy "Admin insert products" on public.products
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "Admin update products" on public.products;
create policy "Admin update products" on public.products
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

drop policy if exists "Admin delete products" on public.products;
create policy "Admin delete products" on public.products
  for delete using (auth.role() = 'authenticated');

drop policy if exists "Admin read orders" on public.orders;
create policy "Admin read orders" on public.orders
  for select using (auth.role() = 'authenticated');

drop policy if exists "Admin update orders" on public.orders;
create policy "Admin update orders" on public.orders
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- 7) تحديث updated_at تلقائي
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_settings_updated on public.site_settings;
create trigger trg_settings_updated before update on public.site_settings
for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated before update on public.products
for each row execute function public.set_updated_at();

-- 8) Storage: أنشئ Bucket يدويًا من لوحة Supabase
--    Storage > New bucket > name: product-images > Public: ON
-- ثم شغّل الـ policies دي:
-- (لو bucket موجود بالفعل، سياسات التخزين بتتظبط من لوحة Storage > Policies)

-- ملاحظة مهمة:
-- بعد تشغيل هذا الملف:
-- 1) اذهب إلى Authentication > Users > Add user وأنشئ حساب الأدمن (إيميل + باسورد)
-- 2) اذهب إلى Storage وأنشئ bucket باسم product-images واجعله Public
-- 3) ضع رابط المشروع و anon key في ملف supabase-config.js
-- Storage policies for product-images bucket
-- شغّلها بعد إنشاء bucket باسم product-images (واجعله Public)

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "Admin upload product images" on storage.objects;
create policy "Admin upload product images" on storage.objects
  for insert with check (bucket_id = 'product-images' and auth.role() = 'authenticated');

drop policy if exists "Admin update product images" on storage.objects;
create policy "Admin update product images" on storage.objects
  for update using (bucket_id = 'product-images' and auth.role() = 'authenticated');

drop policy if exists "Admin delete product images" on storage.objects;
create policy "Admin delete product images" on storage.objects
  for delete using (bucket_id = 'product-images' and auth.role() = 'authenticated');

-- Migration for existing installs
alter table public.products add column if not exists stock_status text not null default 'in_stock';

-- إنشاء bucket الصور تلقائيًا (Public) لو مش موجود
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

-- Notes (apply in Supabase Dashboard as needed)
-- 1) Run the migration lines above on existing projects (ALTER TABLE ... ADD COLUMN IF NOT EXISTS ...).
-- 2) Keep products/images public-read as configured if storefront is public.
-- 3) Orders INSERT is public by policy (storefront checkout). For stronger anti-spam, add CAPTCHA/Edge Function validation.
-- 4) Review Storage bucket "product-images" is Public and policies match your workflow.
-- 5) Rate limit hint: enforce CAPTCHA/rate limits at edge/proxy for anonymous inserts if spam appears.

-- ============================================================
-- 9) ORDER TRACKING UPGRADE  *** شغّل القسم ده مرة واحدة في SQL Editor ***
--    بيضيف حقول التتبع + دالة آمنة تسمح للعميل يشوف طلبه فقط برقم الطلب + الهاتف
-- ============================================================

alter table public.orders add column if not exists updated_at timestamptz not null default now();
alter table public.orders add column if not exists order_code text;
alter table public.orders add column if not exists shipping_company text not null default '';
alter table public.orders add column if not exists tracking_number text not null default '';
alter table public.orders add column if not exists estimated_delivery date;
alter table public.orders add column if not exists status_note text not null default '';

-- رقم مختصر للطلب (يظهر للعميل ويُستخدم في التتبع)
update public.orders
set order_code = upper(left(replace(id::text, '-', ''), 8))
where order_code is null or order_code = '';

create unique index if not exists orders_order_code_uidx on public.orders (order_code);

create or replace function public.set_order_code()
returns trigger as $$
begin
  if new.order_code is null or new.order_code = '' then
    new.order_code := upper(left(replace(new.id::text, '-', ''), 8));
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_orders_code on public.orders;
create trigger trg_orders_code before insert on public.orders
for each row execute function public.set_order_code();

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders
for each row execute function public.set_updated_at();

-- الدالة الآمنة: ترجع الطلب المطابق فقط (رقم الطلب + الهاتف)، بدون السماح بقراءة كل الطلبات
create or replace function public.track_order(p_code text, p_phone text)
returns table (
  id uuid,
  order_code text,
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
  select o.id, o.order_code, o.customer_name, o.city, o.address, o.items, o.total, o.status,
         o.created_at, o.updated_at, o.shipping_company, o.tracking_number,
         o.estimated_delivery, o.status_note
  from public.orders o
  where (
      upper(coalesce(o.order_code, '')) = upper(trim(coalesce(p_code, '')))
      or replace(o.id::text, '-', '') = replace(trim(coalesce(p_code, '')), '-', '')
    )
    and regexp_replace(o.phone, '[^0-9]', '', 'g') = regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
  limit 1;
$$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ملاحظة: لا تضف policy قراءة عامة على جدول orders.
-- التتبع يتم فقط عبر الدالة track_order above، والعميل يحتاج رقم الطلب + رقم الهاتف.
-- لو عندك policy قديمة بقراءة كل الطلبات احذفها:
-- drop policy if exists "Public read orders" on public.orders;
