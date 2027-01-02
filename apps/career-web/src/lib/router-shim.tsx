import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

type SearchObj = Record<string, unknown>;
type RouterLoc = { pathname: string; searchStr: string; search: SearchObj };
type NavigateOpts = { to?: string; search?: SearchObj | ((prev: SearchObj) => SearchObj); replace?: boolean };
type RouterCtxValue = {
  location: RouterLoc;
  navigate: (opts: NavigateOpts) => void;
};

const RouterCtx = createContext<RouterCtxValue | null>(null);

function parseLocation(): RouterLoc {
  if (typeof window === "undefined") return { pathname: "/", searchStr: "", search: {} };
  const params = new URLSearchParams(window.location.search);
  const search: SearchObj = {};
  params.forEach((v, k) => {
    search[k] = v;
  });
  return { pathname: window.location.pathname || "/", searchStr: window.location.search, search };
}

function buildUrl(to: string, search?: SearchObj | ((prev: SearchObj) => SearchObj), prevSearch: SearchObj = {}) {
  const nextSearch = typeof search === "function" ? search(prevSearch) : search;
  if (!nextSearch) return to;
  const params = new URLSearchParams();
  Object.entries(nextSearch).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  });
  const qs = params.toString();
  return qs ? `${to}?${qs}` : to;
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<RouterLoc>(parseLocation);

  useEffect(() => {
    const onPop = () => setLocation(parseLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useMemo(
    () => (opts: NavigateOpts) => {
      const targetPath = !opts.to || opts.to === "." ? window.location.pathname : opts.to;
      const cur = parseLocation();
      const url = buildUrl(targetPath, opts.search, cur.search);
      if (opts.replace) window.history.replaceState({}, "", url);
      else window.history.pushState({}, "", url);
      setLocation(parseLocation());
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const value = useMemo(() => ({ location, navigate }), [location, navigate]);
  return <RouterCtx.Provider value={value}>{children}</RouterCtx.Provider>;
}

function useRouterCtx() {
  const ctx = useContext(RouterCtx);
  if (!ctx) throw new Error("RouterProvider missing");
  return ctx;
}

export function useNavigate() {
  return useRouterCtx().navigate;
}

export function useRouterState<T = { location: RouterLoc }>(opts?: { select?: (s: { location: RouterLoc }) => T }): T {
  const { location } = useRouterCtx();
  const state = { location };
  return (opts?.select ? opts.select(state) : state) as T;
}

export function createFileRoute(_path: string) {
  return (options: Record<string, unknown>) => ({
    options,
    useSearch: () => useRouterCtx().location.search,
    useParams: () => ({}),
    useNavigate: () => useRouterCtx().navigate,
  });
}

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  to: string;
  search?: SearchObj | ((prev: SearchObj) => SearchObj);
  replace?: boolean;
  activeProps?: { className?: string };
  activeOptions?: { exact?: boolean };
};

export function Link({ to, search, replace, activeProps, activeOptions, onClick, className, ...rest }: LinkProps) {
  const { location, navigate } = useRouterCtx();
  const targetTo = !to || to === "." ? location.pathname : to;
  const href = buildUrl(targetTo, search, location.search);
  const isActive = activeOptions?.exact
    ? location.pathname === targetTo
    : location.pathname === targetTo || (targetTo !== "/" && location.pathname.startsWith(targetTo));
  const mergedClass = [className, isActive ? activeProps?.className : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <a
      {...rest}
      href={href}
      className={mergedClass}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        navigate({ to: targetTo, search, replace });
      }}
    />
  );
}

