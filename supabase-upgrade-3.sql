-- ============================================================
-- Royal Sleep - UPGRADE 3
-- 2) Upsell/related products, 3) stock per size, 4) dashboard support, 7) compare support
-- Run once in Supabase SQL Editor after supabase-upgrade-2.sql
-- ============================================================

-- Products: related product IDs for upsell
alter table public.products add column if not exists related_ids text[] not null default '{}'::text[];
create index if not exists products_related_ids_idx on public.products using gin (related_ids);

-- Stock per size is stored inside products.sizes JSON objects as: { "label": "...", "price": 0, "qty": 5 }
-- qty missing/null = unlimited. qty 0 = unavailable.

-- Optional but recommended: atomic order placement + stock decrement
create or replace function public.place_order(
  p_id uuid,
  p_tracking_token text,
  p_customer_name text,
  p_phone text,
  p_customer_email text,
  p_city text,
  p_address text,
  p_notes text,
  p_items jsonb,
  p_total numeric
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item jsonb;
  v_pid uuid;
  v_size text;
  v_qty int;
  v_product record;
  v_sizes jsonb;
  v_i int;
  v_obj jsonb;
  v_label text;
  v_stock int;
  v_found boolean;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2 then raise exception 'invalid_name'; end if;
  if p_phone is null or length(regexp_replace(p_phone, '\D', '', 'g')) < 8 then raise exception 'invalid_phone'; end if;
  if p_city is null or length(trim(p_city)) < 2 then raise exception 'invalid_city'; end if;
  if p_address is null or length(trim(p_address)) < 5 then raise exception 'invalid_address'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'invalid_items'; end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_pid := null;
    begin v_pid := (v_item->>'id')::uuid; exception when others then v_pid := null; end;
    v_size := coalesce(trim(v_item->>'size'), '');
    v_qty := greatest(1, coalesce((v_item->>'qty')::int, 1));
    if v_pid is null then continue; end if;

    select id, sizes, stock_status, is_active into v_product
    from public.products where id = v_pid for update;
    if not found then continue; end if;
    if coalesce(v_product.is_active, false) = false then raise exception 'product_unavailable'; end if;
    if coalesce(v_product.stock_status, 'in_stock') = 'out_of_stock' then raise exception 'product_out_of_stock'; end if;

    v_sizes := case when jsonb_typeof(v_product.sizes) = 'array' then v_product.sizes else '[]'::jsonb end;
    if jsonb_array_length(v_sizes) = 0 then
      continue; -- no size variants tracked
    end if;

    v_found := false;
    for v_i in 0..jsonb_array_length(v_sizes)-1
    loop
      v_obj := v_sizes->v_i;
      if jsonb_typeof(v_obj) = 'string' then
        begin v_obj := (v_obj#>>'{}')::jsonb; exception when others then null; end;
      end if;
      if jsonb_typeof(v_obj) = 'object' then
        v_label := trim(coalesce(v_obj->>'label',''));
      else
        v_label := trim(both '"' from coalesce(v_obj::text,''));
      end if;

      if v_size <> '' and v_label = v_size then
        v_found := true;
        if jsonb_typeof(v_obj) = 'object' and (v_obj ? 'qty') and coalesce(v_obj->>'qty','') <> '' then
          v_stock := coalesce((v_obj->>'qty')::int, 0);
          if v_stock < v_qty then raise exception 'insufficient_stock'; end if;
          v_sizes := jsonb_set(v_sizes, array[v_i::text, 'qty'], to_jsonb(v_stock - v_qty), true);
          update public.products set sizes = v_sizes, updated_at = now() where id = v_pid;
        end if;
        exit;
      end if;
    end loop;

    if v_size <> '' and not v_found then
      -- Size label not found in structured sizes; allow (legacy/plain sizes) to avoid blocking checkout.
      null;
    end if;
  end loop;

  insert into public.orders (id, tracking_token, customer_email, customer_name, phone, city, address, notes, items, total, status)
  values (p_id, p_tracking_token, coalesce(p_customer_email,''), trim(p_customer_name), p_phone, coalesce(p_city,''), trim(p_address), coalesce(p_notes,''), p_items, coalesce(p_total,0), 'new');

  return jsonb_build_object('id', p_id, 'tracking_token', p_tracking_token);
end;
$$;

revoke all on function public.place_order(uuid,text,text,text,text,text,text,text,jsonb,numeric) from public;
grant execute on function public.place_order(uuid,text,text,text,text,text,text,text,jsonb,numeric) to anon, authenticated;
