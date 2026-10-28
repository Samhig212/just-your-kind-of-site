-- Set default initial stock of 100 for all existing and new products
ALTER TABLE public.products ALTER COLUMN stock_quantity SET DEFAULT 100;
UPDATE public.products SET stock_quantity = 100 WHERE stock_quantity IS NULL;

-- Update submit_store_order to safely decrement stock from COALESCE(stock_quantity, 100)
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
    IF COALESCE(v_product.stock_quantity, 100) < v_count THEN RAISE EXCEPTION 'Estoque insuficiente: %', v_product.name; END IF;
    v_total:=v_total+v_product.price*v_count;
  END LOOP;
  INSERT INTO public.sales(total,payment_method,source,status,request_key,delivery_mode,customer_name,customer_phone,delivery_address)
  VALUES(v_total,_payment_method,'site','pending',_req_key,v_mode,v_name,v_phone,v_address) RETURNING id INTO v_id;
  INSERT INTO public.sale_items(sale_id,product_id,name,unit_price,quantity)
  SELECT v_id,p.id,p.name,p.price,(i->>'quantity')::integer FROM jsonb_array_elements(_items) i JOIN public.products p ON p.id=(i->>'productId')::uuid;
  UPDATE public.products p SET stock_quantity = GREATEST(0, COALESCE(p.stock_quantity, 100) - (i->>'quantity')::integer)
  FROM jsonb_array_elements(_items) i WHERE p.id=(i->>'productId')::uuid;
  RETURN jsonb_build_object('id',v_id,'total',v_total);
END;
$function$;

