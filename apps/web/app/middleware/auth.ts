/** Pages that need login: `definePageMeta({ middleware: 'auth' })`. */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth();
  await auth.ensureLoaded();
  if (!auth.loggedIn.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
  }
});
