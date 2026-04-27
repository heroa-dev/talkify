"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-md px-6 py-10">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Sign up</h1>
        <p className="mt-2 text-sm text-zinc-600">After signup, an admin must approve your account.</p>

        <form
          className="mt-6 space-y-3 rounded-lg border border-zinc-200 bg-white p-4 shadow-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setSuccessMessage(null);
            setLoading(true);
            try {
              const result = await apiFetch<{
                user: { status: "PENDING" | "APPROVED" | "BLOCKED"; role: "USER" | "ADMIN" };
              }>("/auth/signup", {
                method: "POST",
                json: { fullName, username, password },
              });
              setSuccessMessage(
                result.user.role === "ADMIN" && result.user.status === "APPROVED"
                  ? "First account created as admin. You can sign in now."
                  : "Signup submitted. Wait for admin approval, then sign in.",
              );
            } catch (err) {
              setError(err instanceof Error ? err.message : "signup_failed");
            } finally {
              setLoading(false);
            }
          }}
        >
          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Full name</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Username</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
            <p className="mt-1 text-xs text-zinc-500">Letters, numbers, underscore. Unique.</p>
          </label>

          <label className="block">
            <span className="text-sm font-medium text-zinc-700">Password</span>
            <input
              className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type="password"
              autoComplete="new-password"
              required
            />
            <p className="mt-1 text-xs text-zinc-500">Minimum 6 characters.</p>
          </label>

          {successMessage ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {successMessage}
            </div>
          ) : null}

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          <button
            disabled={loading}
            className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Create account"}
          </button>

          <p className="text-sm text-zinc-600">
            Already have an account?{" "}
            <Link className="font-medium text-zinc-900 underline" href="/login">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

