"use client";

import { API_URL, apiFetch } from "@/lib/api";
import { useEffect, useState } from "react";

export default function AdminExportPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch("/me")
      .then(() => {})
      .catch((e) => setError(e instanceof Error ? e.message : "unauthorized"));
  }, []);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Export</h1>
        <p className="mt-1 text-sm text-zinc-600">Download all posts and comments.</p>

        {error ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <a
            className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm hover:bg-zinc-50"
            href={`${API_URL}/export/posts.xlsx`}
          >
            <div className="text-sm font-medium text-zinc-900">Excel (.xlsx)</div>
            <div className="mt-1 text-xs text-zinc-600">Posts sheet + Comments sheet</div>
          </a>
          <a
            className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm hover:bg-zinc-50"
            href={`${API_URL}/export/posts.pdf`}
          >
            <div className="text-sm font-medium text-zinc-900">PDF (.pdf)</div>
            <div className="mt-1 text-xs text-zinc-600">Printable export</div>
          </a>
        </div>
      </div>
    </div>
  );
}

