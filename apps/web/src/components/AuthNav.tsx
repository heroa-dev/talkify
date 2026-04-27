"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import NotificationBell from "@/components/NotificationBell";
import UserAvatar from "@/components/UserAvatar";
import { FaGear, FaMoon, FaRightFromBracket, FaSun } from "react-icons/fa6";

type CurrentUser = {
  id: string;
  fullName: string;
  username: string;
  role: "USER" | "ADMIN";
  avatarUrl?: string | null;
};

export default function AuthNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    const stored = window.localStorage.getItem("theme");
    if (stored === "dark" || stored === "light") return stored;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMe() {
      try {
        const data = await apiFetch<{ user: CurrentUser }>("/me");
        if (!cancelled) setUser(data.user);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    void loadMe();
    window.addEventListener("profile-updated", loadMe);
    return () => {
      cancelled = true;
      window.removeEventListener("profile-updated", loadMe);
    };
  }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.classList.toggle("light", theme === "light");
    window.localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target)) return;
      setMenuOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  async function logout() {
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => null);
    window.localStorage.removeItem("authToken");
    window.dispatchEvent(new Event("auth-token-changed"));
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
  }

  if (!loaded) {
    return (
      <nav className="flex items-center gap-4 text-sm">
        <Link className="text-zinc-700 hover:text-zinc-900" href="/posts">
          Posts
        </Link>
      </nav>
    );
  }

  return (
    <nav className="flex items-center gap-4 text-sm">
      <Link className="text-zinc-700 hover:text-zinc-900" href="/posts">
        Posts
      </Link>

      <Link className="text-zinc-700 hover:text-zinc-900" href="/help">
        Help
      </Link>

      {user?.role === "ADMIN" ? (
        <Link className="text-zinc-700 hover:text-zinc-900" href="/admin">
          Admin
        </Link>
      ) : null}

      {user ? (
        <>
          <NotificationBell />
          <div ref={menuRef} className="relative">
            <button
              type="button"
              className="flex max-w-48 cursor-pointer items-center gap-2 rounded-md px-1 py-0.5 text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Open user menu"
              aria-expanded={menuOpen}
            >
              <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} />
              <span className="truncate text-xs">{user.fullName}</span>
            </button>

            {menuOpen ? (
              <div className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 shadow-xl">
                <div className="border-b border-zinc-100 px-3 py-2">
                  <div className="truncate text-sm font-medium text-zinc-900">{user.fullName}</div>
                  <div className="truncate text-xs text-zinc-500">@{user.username}</div>
                </div>
                <Link
                  href="/profile"
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                  onClick={() => setMenuOpen(false)}
                >
                  <FaGear aria-hidden="true" />
                  Profile setting
                </Link>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
                  onClick={toggleTheme}
                >
                  {theme === "dark" ? <FaSun aria-hidden="true" /> : <FaMoon aria-hidden="true" />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                  onClick={() => void logout()}
                >
                  <FaRightFromBracket aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <Link className="text-zinc-700 hover:text-zinc-900" href="/login">
          Sign in
        </Link>
      )}
    </nav>
  );
}
