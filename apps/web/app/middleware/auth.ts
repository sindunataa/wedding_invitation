/** Pages that need login: `definePageMeta({ middleware: 'auth' })`. */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth();
  if (!(await auth.ensureLoaded())) {
    // The API did not answer, so we do not know who this is. Sending them to the login page would
    // only fail there too (and look like a lost session); the error page waits for the API instead.
    return createError({
      statusCode: 503,
      statusMessage: 'Server tidak bisa dihubungi',
      data: { retry: to.fullPath },
      fatal: true,
    });
  }
  if (!auth.loggedIn.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
  }
});
