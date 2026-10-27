ALTER TABLE public.products ADD COLUMN image_path text;
ALTER TABLE public.sales ADD COLUMN source text NOT NULL DEFAULT 'pdv', ADD COLUMN status text NOT NULL DEFAULT 'confirmed', ADD COLUMN request_key uuid UNIQUE;
CREATE POLICY "Admin update sale status" ON public.sales FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
GRANT UPDATE ON public.sales TO authenticated;
CREATE POLICY "Owner upload product images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='product-images' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Owner read product images" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='product-images' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "Owner delete product images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='product-images' AND public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.submit_store_order(_items jsonb, _request_key uuid, _payment_method text DEFAULT 'Não informado') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_id uuid; v_total numeric; v_existing public.sales; v_item jsonb; v_product public.products; v_count integer;
BEGIN
IF _request_key IS NULL OR jsonb_typeof(_items)<>'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Pedido inválido'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(_request_key::text,0));
SELECT * INTO v_existing FROM public.sales WHERE request_key=_request_key;
IF FOUND THEN RETURN jsonb_build_object('id',v_existing.id,'total',v_existing.total); END IF;
IF _payment_method NOT IN ('Não informado','Dinheiro','Pix','Cartão de crédito','Cartão de débito') THEN RAISE EXCEPTION 'Pagamento inválido'; END IF;
v_total:=0;
FOR v_item IN SELECT * FROM jsonb_array_elements(_items) LOOP
v_count:=(v_item->>'quantity')::integer;
IF v_count IS NULL OR v_count NOT BETWEEN 1 AND 999 THEN RAISE EXCEPTION 'Quantidade inválida'; END IF;
SELECT * INTO v_product FROM public.products WHERE id=(v_item->>'productId')::uuid AND active=true FOR SHARE;
IF NOT FOUND OR v_product.price<=0 THEN RAISE EXCEPTION 'Produto indisponível'; END IF;
v_total:=v_total+v_product.price*v_count;
END LOOP;
INSERT INTO public.sales(total,payment_method,source,status,request_key) VALUES(v_total,_payment_method,'site','pending',_request_key) RETURNING id INTO v_id;
INSERT INTO public.sale_items(sale_id,product_id,name,unit_price,quantity) SELECT v_id,p.id,p.name,p.price,(i->>'quantity')::integer FROM jsonb_array_elements(_items) i JOIN public.products p ON p.id=(i->>'productId')::uuid;
RETURN jsonb_build_object('id',v_id,'total',v_total);
END; $$;
REVOKE ALL ON FUNCTION public.submit_store_order(jsonb,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_store_order(jsonb,uuid,text) TO anon,authenticated,service_role;
ALTER TABLE public.sales ADD CONSTRAINT sales_source_valid CHECK(source IN ('site','pdv')), ADD CONSTRAINT sales_status_valid CHECK(status IN ('pending','confirmed','cancelled'));
