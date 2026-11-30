/**
 * $fetch bound to the API. Sends the session cookie from the browser, and during SSR forwards the
 * visitor's cookie to the API and the API's Set-Cookie back to the visitor.
 */
export function useApi() {
  const config = useRuntimeConfig();
  const event = import.meta.server ? useRequestEvent() : undefined;
  const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined;

  return $fetch.create({
    baseURL: config.public.apiBase,
    credentials: 'include',
    headers,
    onResponse({ response }) {
      if (event) {
        for (const cookie of response.headers.getSetCookie()) {
          event.node.res.appendHeader('set-cookie', cookie);
        }
      }
    },
  });
}
