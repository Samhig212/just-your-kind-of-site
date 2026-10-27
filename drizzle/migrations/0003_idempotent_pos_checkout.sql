CREATE OR REPLACE FUNCTION public.submit_pos_sale(_items jsonb,_request_key uuid,_payment_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_result jsonb;
BEGIN
IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Sem permissão'; END IF;
v_result:=public.submit_store_order(_items,_request_key,_payment_method);
UPDATE public.sales SET source='pdv',status='confirmed',user_id=auth.uid() WHERE request_key=_request_key AND status='pending';
RETURN v_result;
END; $$;
REVOKE ALL ON FUNCTION public.submit_pos_sale(jsonb,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_pos_sale(jsonb,uuid,text) TO authenticated,service_role;