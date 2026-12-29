import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

interface RouterLocation {
  pathname: string;
  search: string;
}

interface NavigateOptions {
  replace?: boolean;
}

interface RouterContextValue {
  pathname: string;
  search: string;
  navigate: (to: string, options?: NavigateOptions) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function readLocation(): RouterLocation {
  if (typeof window === "undefined") {
    return { pathname: "/", search: "" };
  }
  return {
    pathname: window.location.pathname || "/",
    search: window.location.search || "",
  };
}

function normalizePath(target: string): RouterLocation {
  if (typeof window === "undefined") {
    const [pathname = "/", search = ""] = target.split("?");
    return {
      pathname: pathname || "/",
      search: search ? `?${search}` : "",
    };
  }
  const url = new URL(target, window.location.origin);
  return {
    pathname: url.pathname || "/",
    search: url.search || "",
  };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<RouterLocation>(readLocation);

  useEffect(() => {
    const onPopState = () => setLocation(readLocation());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: NavigateOptions) => {
    const next = normalizePath(to);
    const full = `${next.pathname}${next.search}`;
    if (options?.replace) {
      window.history.replaceState(null, "", full);
    } else if (
      `${window.location.pathname}${window.location.search}` !== full
    ) {
      window.history.pushState(null, "", full);
    }
    setLocation(next);
  }, []);

  const value = useMemo<RouterContextValue>(
    () => ({
      pathname: location.pathname,
      search: location.search,
      navigate,
    }),
    [location.pathname, location.search, navigate],
  );

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error("useRouter must be used inside a RouterProvider.");
  }
  return ctx;
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  replace?: boolean;
}

export function Link({ to, replace, onClick, ...rest }: LinkProps) {
  const { navigate } = useRouter();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      rest.target === "_blank"
    ) {
      return;
    }
    event.preventDefault();
    navigate(to, { replace });
  };

  return <a href={to} onClick={handleClick} {...rest} />;
}

export function sanitizeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/workspace";
  }
  return raw;
}
