create or replace function public.create_sale(_items jsonb, _payment_method text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_user uuid := auth.uid();
  v_total numeric(10,2);
begin
  if v_user is null or not public.has_role(v_user, 'admin') then
    raise exception 'Sem permissão';
  end if;

  if _items is null or jsonb_array_length(_items) = 0 then
    raise exception 'Carrinho vazio';
  end if;

  select coalesce(sum(p.price * (item->>'quantity')::int), 0)
    into v_total
    from jsonb_array_elements(_items) as item
    join public.products p on p.id = (item->>'productId')::uuid
    where p.active = true;

  if v_total <= 0 then
    raise exception 'Itens inválidos';
  end if;

  insert into public.sales (total, payment_method, user_id)
  values (v_total, _payment_method, v_user)
  returning id into v_sale_id;

  insert into public.sale_items (sale_id, product_id, name, unit_price, quantity)
  select v_sale_id, p.id, p.name, p.price, (item->>'quantity')::int
  from jsonb_array_elements(_items) as item
  join public.products p on p.id = (item->>'productId')::uuid
  where p.active = true;

  return v_sale_id;
end;
$$;

revoke execute on function public.create_sale(jsonb, text) from anon, public;
grant execute on function public.create_sale(jsonb, text) to authenticated;