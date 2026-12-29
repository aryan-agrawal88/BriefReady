import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  type AuthenticatedUser,
} from "../../shared/api/auth";
import { ApiError } from "../../shared/api/client";
import { parseAuthError } from "./authErrors";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface LoginInput {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: AuthenticatedUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  refreshSession: () => Promise<AuthenticatedUser | null>;
  login: (input: LoginInput) => Promise<AuthenticatedUser>;
  register: (input: RegisterInput) => Promise<AuthenticatedUser>;
  logout: () => Promise<void>;
  handleSessionExpired: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  /** Optional override for tests to avoid firing an initial /auth/me/ request. */
  skipInitialFetch?: boolean;
  initialUser?: AuthenticatedUser | null;
  initialStatus?: AuthStatus;
}

export function AuthProvider({
  children,
  skipInitialFetch = false,
  initialUser = null,
  initialStatus,
}: AuthProviderProps) {
  const [user, setUser] = useState<AuthenticatedUser | null>(initialUser);
  const [status, setStatus] = useState<AuthStatus>(
    initialStatus ?? (initialUser ? "authenticated" : skipInitialFetch ? "unauthenticated" : "loading"),
  );
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const activeCheckRef = useRef<Promise<AuthenticatedUser | null> | null>(null);
  const hadSessionRef = useRef<boolean>(Boolean(initialUser));
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshSession = useCallback(async (): Promise<AuthenticatedUser | null> => {
    if (activeCheckRef.current) {
      return activeCheckRef.current;
    }

    const request = (async () => {
      try {
        const currentUser = await getCurrentUser();
        hadSessionRef.current = true;
        if (mountedRef.current) {
          setUser(currentUser);
          setStatus("authenticated");
          setSessionNotice(null);
        }
        return currentUser;
      } catch (error) {
        const isUnauthenticated =
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403);

        if (mountedRef.current) {
          if (hadSessionRef.current && isUnauthenticated) {
            setSessionNotice(
              "Your session expired. Sign in again to access saved account features.",
            );
          } else if (!isUnauthenticated) {
            const parsed = parseAuthError(error);
            if (parsed.formError) {
              setSessionNotice(parsed.formError);
            }
          }
          hadSessionRef.current = false;
          setUser(null);
          setStatus("unauthenticated");
        }
        return null;
      } finally {
        activeCheckRef.current = null;
      }
    })();

    activeCheckRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    if (skipInitialFetch) return;
    void refreshSession();
  }, [refreshSession, skipInitialFetch]);

  const login = useCallback(async (input: LoginInput): Promise<AuthenticatedUser> => {
    const authenticatedUser = await loginAccount({
      username: input.username.trim(),
      password: input.password,
      remember_me: Boolean(input.rememberMe),
    });
    hadSessionRef.current = true;
    if (mountedRef.current) {
      setUser(authenticatedUser);
      setStatus("authenticated");
      setSessionNotice(null);
    }
    return authenticatedUser;
  }, []);

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthenticatedUser> => {
      // NOTE: Django's /api/auth/register/ creates the account and profile
      // but does NOT establish a session cookie, so status remains unchanged
      // until the user explicitly signs in.
      return registerAccount({
        username: input.username.trim(),
        email: input.email.trim(),
        password: input.password,
      });
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutAccount();
    } catch (error) {
      // Treat already-expired sessions as signed out locally.
      if (!(error instanceof ApiError && (error.status === 401 || error.status === 403))) {
        throw error;
      }
    } finally {
      hadSessionRef.current = false;
      if (mountedRef.current) {
        setUser(null);
        setStatus("unauthenticated");
      }
    }
  }, []);

  const handleSessionExpired = useCallback(() => {
    hadSessionRef.current = false;
    if (mountedRef.current) {
      setUser(null);
      setStatus("unauthenticated");
      setSessionNotice(
        "Your session has expired. Please sign in again to continue.",
      );
    }
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated" && user !== null,
      isLoading: status === "loading",
      sessionNotice,
      clearSessionNotice,
      refreshSession,
      login,
      register,
      logout,
      handleSessionExpired,
    }),
    [
      clearSessionNotice,
      handleSessionExpired,
      login,
      logout,
      refreshSession,
      register,
      sessionNotice,
      status,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}
