/** Loads the session once per visit: on the server for SSR, then reused by the client. */
export default defineNuxtPlugin(async () => {
  const loaded = useState('auth:loaded', () => false);
  if (loaded.value) {
    return;
  }
  const { refresh } = useAuth();
  try {
    await refresh();
  } catch (err) {
    // API down: carry on as a guest; pages that need login will redirect.
    console.error('[auth] could not load the session', err);
  }
  loaded.value = true;
});
