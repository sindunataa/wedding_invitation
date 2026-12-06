/** Business details from runtime config (NUXT_PUBLIC_BUSINESS_*), with the app name as fallback. */
export function useBusiness() {
  const config = useRuntimeConfig();
  const b = config.public.business;
  const whatsapp = String(b.whatsapp ?? '').replace(/\D/g, '');
  return {
    name: String(b.name || config.public.appName),
    email: String(b.email ?? ''),
    whatsapp,
    whatsappUrl: whatsapp ? `https://wa.me/${whatsapp}` : '',
    address: String(b.address ?? ''),
  };
}
