-- ============================================================================
-- MIGRAÇÃO 0008: BLINDAGEM DE SEGURANÇA E PROTEÇÃO DE DADOS SENSÍVEIS (RLS)
-- Impede qualquer leitura ou manipulação indevida via F5, F12 ou chamadas diretas
-- ============================================================================

-- 1. Garante RLS habilitado e forçado em todas as tabelas críticas
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 2. Revoga qualquer privilégio indevido de visitantes anônimos (anon) sobre dados sensíveis
REVOKE ALL ON public.sales FROM anon;
REVOKE ALL ON public.sale_items FROM anon;
REVOKE ALL ON public.user_roles FROM anon;

-- 3. Impede que usuários comuns (clientes logados) possam alterar roles ou se promover a admin
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM authenticated;

-- 4. Impede enumeração de administradores por visitantes anônimos
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- 5. Garante que clientes logados (authenticated não-admin) também possam ler apenas produtos ativos
DROP POLICY IF EXISTS "Authenticated can view active products" ON public.products;
CREATE POLICY "Authenticated can view active products"
  ON public.products FOR SELECT TO authenticated
  USING (active = true);

-- 6. Confirma que APENAS administradores podem ler/atualizar vendas e itens (dados de clientes/faturamento)
DROP POLICY IF EXISTS "Admin can view sales" ON public.sales;
CREATE POLICY "Admin can view sales"
  ON public.sales FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Admin can view sale items" ON public.sale_items;
CREATE POLICY "Admin can view sale items"
  ON public.sale_items FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
