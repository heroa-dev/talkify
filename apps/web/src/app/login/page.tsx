"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-md px-6 py-10">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Sign in</h1>
        <p className="mt-2 text-sm text-zinc-600">
          No email required. Accounts must be approved by an admin.
        </p>

        <form
          className="mt-6 space-y-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setLoading(true);
            try {
              const data = await apiFetch<{ token: string }>("/auth/login", {
                method: "POST",
                json: { username, password },
              });
              localStorage.setItem("authToken", data.token);
              window.dispatchEvent(new Event("auth-token-changed"));
              router.push("/posts");
            } catch (err) {
              setError(err instanceof Error ? err.message : "login_failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Username</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Password</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="current-password"
              required
            />
          </label>

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <button
            disabled={loading}
            className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="text-sm text-zinc-600">
            New here?{" "}
            <Link className="font-medium text-zinc-900 underline" href="/signup">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

