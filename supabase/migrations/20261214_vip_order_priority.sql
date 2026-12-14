-- Keep drafts private and preserve existing admin access.
ALTER POLICY vip_product_visibility ON public.products
  USING (public.is_admin() OR lower(status) = 'active');
