/** Login/register pages: logged-in users go straight to the dashboard. */
export default defineNuxtRouteMiddleware(() => {
  const { loggedIn } = useAuth();
  if (loggedIn.value) {
    return navigateTo('/dashboard');
  }
});
