/** Pages that need login: `definePageMeta({ middleware: 'auth' })`. */
export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useAuth();
  if (!loggedIn.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } });
  }
});
