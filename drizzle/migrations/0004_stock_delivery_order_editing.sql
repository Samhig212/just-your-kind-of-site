ALTER TABLE public.products ADD COLUMN stock_quantity integer;
COMMENT ON COLUMN public.products.stock_quantity IS 'Quantidade em estoque; NULL = sem controle de estoque';

ALTER TABLE public.sales ADD COLUMN delivery_mode text;
ALTER TABLE public.sales ADD COLUMN customer_name text;
ALTER TABLE public.sales ADD COLUMN customer_phone text;
ALTER TABLE public.sales ADD COLUMN delivery_address text;

DROP FUNCTION public.submit_store_order(jsonb, uuid, text);

CREATE OR REPLACE FUNCTION public.submit_store_order(_items jsonb, _req_key uuid, _payment_method text DEFAULT 'Não informado'::text, _delivery jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id uuid; v_total numeric; v_existing public.sales; v_item jsonb; v_product public.products; v_count integer;
  v_mode text; v_name text; v_phone text; v_address text;
BEGIN
  IF _req_key IS NULL OR jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_req_key::text,0));
  SELECT * INTO v_existing FROM public.sales WHERE request_key = _req_key;
  IF FOUND THEN RETURN jsonb_build_object('id',v_existing.id,'total',v_existing.total); END IF;
  IF _payment_method NOT IN ('Não informado','Dinheiro','Pix','Cartão de crédito','Cartão de débito') THEN RAISE EXCEPTION 'Pagamento inválido'; END IF;
  IF _delivery IS NOT NULL THEN
    v_mode := _delivery->>'mode';
    v_name := nullif(trim(coalesce(_delivery->>'name','')),'');
    v_phone := nullif(trim(coalesce(_delivery->>'phone','')),'');
    v_address := nullif(trim(coalesce(_delivery->>'address','')),'');
    IF v_mode NOT IN ('entrega','retirada') THEN RAISE EXCEPTION 'Modo de entrega inválido'; END IF;
    IF v_name IS NULL OR v_phone IS NULL THEN RAISE EXCEPTION 'Informe nome e telefone'; END IF;
    IF v_mode='entrega' AND v_address IS NULL THEN RAISE EXCEPTION 'Informe o endereço de entrega'; END IF;
  END IF;
  v_total:=0;
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_count:=(v_item->>'quantity')::integer;
    IF v_count IS NULL OR v_count NOT BETWEEN 1 AND 999 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
    SELECT * INTO v_product FROM public.products WHERE id=(v_item->>'productId')::uuid AND active=true FOR SHARE;
    IF NOT FOUND OR v_product.price<=0 THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
    IF v_product.stock_quantity IS NOT NULL AND v_product.stock_quantity < v_count THEN RAISE EXCEPTION 'Estoque insuficiente: %', v_product.name; END IF;
    v_total:=v_total+v_product.price*v_count;
  END LOOP;
  INSERT INTO public.sales(total,payment_method,source,status,request_key,delivery_mode,customer_name,customer_phone,delivery_address)
  VALUES(v_total,_payment_method,'site','pending',_req_key,v_mode,v_name,v_phone,v_address) RETURNING id INTO v_id;
  INSERT INTO public.sale_items(sale_id,product_id,name,unit_price,quantity)
  SELECT v_id,p.id,p.name,p.price,(i->>'quantity')::integer FROM jsonb_array_elements(_items) i JOIN public.products p ON p.id=(i->>'productId')::uuid;
  UPDATE public.products p SET stock_quantity = p.stock_quantity - (i->>'quantity')::integer
  FROM jsonb_array_elements(_items) i WHERE p.id=(i->>'productId')::uuid AND p.stock_quantity IS NOT NULL;
  RETURN jsonb_build_object('id',v_id,'total',v_total);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.submit_store_order(jsonb,uuid,text,jsonb) TO anon;
GRANT EXECUTE ON FUNCTION public.submit_store_order(jsonb,uuid,text,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_sale_items(_sale_id uuid, _items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_sale public.sales; v_item jsonb; v_product public.products; v_count integer; v_total numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  SELECT * INTO v_sale FROM public.sales WHERE id=_sale_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
  UPDATE public.products p SET stock_quantity = p.stock_quantity + si.quantity
  FROM public.sale_items si WHERE si.sale_id=_sale_id AND si.product_id=p.id AND p.stock_quantity IS NOT NULL;
  DELETE FROM public.sale_items WHERE sale_id=_sale_id;
  v_total:=0;
  FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    v_count:=(v_item->>'quantity')::integer;
    IF v_count IS NULL OR v_count NOT BETWEEN 1 AND 999 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
    SELECT * INTO v_product FROM public.products WHERE id=(v_item->>'productId')::uuid;
    IF NOT FOUND THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
    IF v_product.stock_quantity IS NOT NULL AND v_product.stock_quantity < v_count THEN RAISE EXCEPTION 'Estoque insuficiente: %', v_product.name; END IF;
    v_total:=v_total+v_product.price*v_count;
  END LOOP;
  INSERT INTO public.sale_items(sale_id,product_id,name,unit_price,quantity)
  SELECT _sale_id,p.id,p.name,p.price,(i->>'quantity')::integer FROM jsonb_array_elements(_items) i JOIN public.products p ON p.id=(i->>'productId')::uuid;
  UPDATE public.products p SET stock_quantity = p.stock_quantity - (i->>'quantity')::integer
  FROM jsonb_array_elements(_items) i WHERE p.id=(i->>'productId')::uuid AND p.stock_quantity IS NOT NULL;
  UPDATE public.sales SET total=v_total WHERE id=_sale_id;
  RETURN jsonb_build_object('id',_sale_id,'total',v_total);
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_sale(_sale_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
  UPDATE public.products p SET stock_quantity = p.stock_quantity + si.quantity
  FROM public.sale_items si WHERE si.sale_id=_sale_id AND si.product_id=p.id AND p.stock_quantity IS NOT NULL;
  DELETE FROM public.sale_items WHERE sale_id=_sale_id;
  DELETE FROM public.sales WHERE id=_sale_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  RETURN jsonb_build_object('ok',true);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.update_sale_items(uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_sale(uuid) TO authenticated;