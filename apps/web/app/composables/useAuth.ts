import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserDto,
} from '@wedding/types';

/**
 * Logged-in user state (shared across the app and transferred from SSR) plus auth actions.
 * The session is loaded lazily with `ensureLoaded()` (by the auth/guest middleware and pages that
 * show the user), so public invitation pages never ask the API who is logged in.
 */
export function useAuth() {
  const user = useState<UserDto | null>('auth:user', () => null);
  const loaded = useState('auth:loaded', () => false);
  const api = useApi();

  /** Loads the current user; a 401 simply means "not logged in". */
  async function refresh(): Promise<void> {
    try {
      user.value = (await api<AuthResponse>('/auth/me')).user;
    } catch (err) {
      if (isUnauthorized(err)) {
        user.value = null;
        return;
      }
      throw err;
    }
  }

  /**
   * Loads the session once per visit (on the server during SSR, reused by the client). Returns false
   * when the API could not answer (down, restarting, failing): the session is then unknown, not
   * missing, and the next call asks again. Public pages may carry on as a guest; pages that need
   * login must not treat it as logged out (see the auth middleware).
   */
  async function ensureLoaded(): Promise<boolean> {
    if (loaded.value) return true;
    try {
      await refresh();
    } catch (err) {
      console.error('[auth] could not load the session', err);
      return false;
    }
    loaded.value = true;
    return true;
  }

  async function login(body: LoginRequest): Promise<void> {
    user.value = (await api<AuthResponse>('/auth/login', { method: 'POST', body })).user;
    loaded.value = true;
  }

  async function register(body: RegisterRequest): Promise<void> {
    user.value = (await api<AuthResponse>('/auth/register', { method: 'POST', body })).user;
    loaded.value = true;
  }

  async function logout(): Promise<void> {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      user.value = null;
    }
    await navigateTo('/login');
  }

  async function updateProfile(body: UpdateProfileRequest): Promise<void> {
    user.value = (await api<AuthResponse>('/users/me', { method: 'PATCH', body })).user;
  }

  async function changePassword(body: ChangePasswordRequest): Promise<void> {
    await api('/auth/password', { method: 'POST', body });
  }

  return {
    user: readonly(user),
    loggedIn: computed(() => user.value !== null),
    refresh,
    ensureLoaded,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
  };
}
