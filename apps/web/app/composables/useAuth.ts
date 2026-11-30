import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserDto,
} from '@wedding/types';

/** Logged-in user state (shared across the app and transferred from SSR) plus auth actions. */
export function useAuth() {
  const user = useState<UserDto | null>('auth:user', () => null);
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

  async function login(body: LoginRequest): Promise<void> {
    user.value = (await api<AuthResponse>('/auth/login', { method: 'POST', body })).user;
  }

  async function register(body: RegisterRequest): Promise<void> {
    user.value = (await api<AuthResponse>('/auth/register', { method: 'POST', body })).user;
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
    login,
    register,
    logout,
    updateProfile,
    changePassword,
  };
}
