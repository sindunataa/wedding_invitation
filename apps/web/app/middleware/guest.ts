/** Login/register pages: logged-in users go straight to the dashboard. */
export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuth();
  await auth.ensureLoaded();
  if (auth.loggedIn.value) {
    return navigateTo('/dashboard');
  }
});
