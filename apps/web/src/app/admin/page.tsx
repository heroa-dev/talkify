"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import UserAvatar from "@/components/UserAvatar";
import { FaBan, FaCheck, FaCommentDots, FaFileExport, FaLockOpen, FaNoteSticky, FaTrash, FaUserShield } from "react-icons/fa6";

type AdminUser = {
  id: string;
  fullName: string;
  username: string;
  createdAt: string;
  role: "USER" | "ADMIN";
  status: "PENDING" | "APPROVED" | "BLOCKED";
  avatarUrl?: string | null;
  _count: { posts: number; comments: number; reactions: number };
};

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const { users } = await apiFetch<{ users: AdminUser[] }>("/admin/users");
      setUsers(users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed_to_load");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const totals = useMemo(
    () => ({
      pending: users.filter((u) => u.status === "PENDING").length,
      approved: users.filter((u) => u.status === "APPROVED").length,
      blocked: users.filter((u) => u.status === "BLOCKED").length,
    }),
    [users],
  );

  async function act(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "action_failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Admin</h1>
            <p className="mt-1 text-sm text-zinc-600">Approve new users, block, or delete.</p>
          </div>
          <a
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
            href="/admin/export"
          >
            <span className="inline-flex items-center gap-2">
              <FaFileExport aria-hidden="true" />
              Export
            </span>
          </a>
        </div>

        {error ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Summary label="Pending" value={totals.pending} />
          <Summary label="Approved" value={totals.approved} />
          <Summary label="Blocked" value={totals.blocked} />
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-100 px-4 py-3 text-sm font-medium text-zinc-800">
            Users ({users.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Contribution</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link href={`/users/${u.id}`} className="flex items-center gap-3">
                        <UserAvatar fullName={u.fullName} avatarUrl={u.avatarUrl} size="md" />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-zinc-900">{u.fullName}</span>
                          <span className="block truncate text-xs text-zinc-500">@{u.username}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-zinc-600">{u.role}</td>
                    <td className="px-4 py-3">
                      <Contribution user={u} />
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">{new Date(u.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Actions user={u} busy={busyId === u.id} act={act} />
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No users.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div className="mt-1 text-xl font-semibold text-zinc-900">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: AdminUser["status"] }) {
  const className =
    status === "APPROVED"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "PENDING"
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : "border-red-200 bg-red-50 text-red-700";

  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${className}`}>
      {status}
    </span>
  );
}

function Contribution({ user }: { user: AdminUser }) {
  const total = user._count.posts + user._count.comments;
  const label = total >= 30 ? "High" : total >= 10 ? "Active" : total > 0 ? "Light" : "None";

  return (
    <div>
      <div className="text-xs font-medium text-zinc-900">{label}</div>
      <div className="mt-1 flex gap-3 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <FaNoteSticky aria-hidden="true" />
          {user._count.posts} posts
        </span>
        <span className="inline-flex items-center gap-1">
          <FaCommentDots aria-hidden="true" />
          {user._count.comments} comments
        </span>
      </div>
    </div>
  );
}

function Actions({
  user,
  busy,
  act,
}: {
  user: AdminUser;
  busy: boolean;
  act: (id: string, fn: () => Promise<void>) => Promise<void>;
}) {
  return (
    <>
      {user.status === "PENDING" ? (
        <button
          disabled={busy}
          className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          onClick={() => act(user.id, async () => apiFetch(`/admin/users/${user.id}/approve`, { method: "POST" }))}
        >
          <span className="inline-flex items-center gap-1.5">
            <FaCheck aria-hidden="true" />
            Approve
          </span>
        </button>
      ) : null}
      {user.status === "BLOCKED" ? (
        <button
          disabled={busy}
          className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          onClick={() => act(user.id, async () => apiFetch(`/admin/users/${user.id}/unblock`, { method: "POST" }))}
        >
          <span className="inline-flex items-center gap-1.5">
            <FaLockOpen aria-hidden="true" />
            Unblock
          </span>
        </button>
      ) : (
        <button
          disabled={busy}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
          onClick={() => act(user.id, async () => apiFetch(`/admin/users/${user.id}/block`, { method: "POST" }))}
        >
          <span className="inline-flex items-center gap-1.5">
            <FaBan aria-hidden="true" />
            Block
          </span>
        </button>
      )}
      {user.role !== "ADMIN" ? (
        <button
          disabled={busy}
          className="rounded-md border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
          onClick={() => act(user.id, async () => apiFetch(`/admin/users/${user.id}/make-admin`, { method: "POST" }))}
        >
          <span className="inline-flex items-center gap-1.5">
            <FaUserShield aria-hidden="true" />
            Make admin
          </span>
        </button>
      ) : null}
      <button
        disabled={busy}
        className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 disabled:opacity-60"
        onClick={() => act(user.id, async () => apiFetch(`/admin/users/${user.id}`, { method: "DELETE" }))}
      >
        <span className="inline-flex items-center gap-1.5">
          <FaTrash aria-hidden="true" />
          Delete
        </span>
      </button>
    </>
  );
}

