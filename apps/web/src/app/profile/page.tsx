"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import UserAvatar from "@/components/UserAvatar";
import UserProfileDetails from "@/components/UserProfileDetails";
import { FaEye, FaEyeSlash, FaPen } from "react-icons/fa6";

type CurrentUser = {
  id: string;
  fullName: string;
  username: string;
  role: "USER" | "ADMIN";
  avatarUrl?: string | null;
};

type ProfileStats = {
  posts: { total: number; week: number; month: number; year: number };
  comments: { total: number; week: number; month: number; year: number };
};

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [profileStats, setProfileStats] = useState<ProfileStats | null>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch<{ user: CurrentUser }>("/me");
        setUser(data.user);
        setFullName(data.user.fullName);
        setUsername(data.user.username);
        setAvatarUrl(data.user.avatarUrl || null);
        const profile = await apiFetch<{ stats: ProfileStats }>(`/users/${data.user.id}/profile`);
        setProfileStats(profile.stats);
      } catch {
        router.push("/login");
      }
    }

    void load();
  }, [router]);

  async function saveAvatar(nextAvatarUrl: string | null) {
    if (!user) return;

    const previousAvatarUrl = avatarUrl;
    setAvatarUrl(nextAvatarUrl);
    setError(null);
    setSaved(false);
    setPasswordSaved(false);
    setSavingAvatar(true);
    try {
      const data = await apiFetch<{ user: CurrentUser }>("/me", {
        method: "PATCH",
        json: {
          fullName: user.fullName,
          username: user.username,
          avatarUrl: nextAvatarUrl,
        },
      });
      setUser(data.user);
      window.dispatchEvent(new Event("profile-updated"));
      router.refresh();
    } catch (err) {
      setAvatarUrl(previousAvatarUrl);
      setError(err instanceof Error ? err.message : "failed_to_save_avatar");
    } finally {
      setSavingAvatar(false);
    }
  }

  async function readAvatar(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }
    if (file.size > 1_000_000) {
      setError("Avatar image must be under 1 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => void saveAvatar(String(reader.result));
    reader.readAsDataURL(file);
  }

  if (!user) {
    return <div className="mx-auto max-w-xl px-6 py-10 text-sm text-zinc-600">Loading profile...</div>;
  }

  return (
    <div className="min-h-dvh bg-zinc-50">
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Profile</h1>
        <p className="mt-1 text-sm text-zinc-600">Update your account details, avatar, and password.</p>

        <section className="mt-6 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-5">
            <div className="flex items-center gap-4">
              <label className="group relative cursor-pointer rounded-full ring-2 ring-transparent transition hover:ring-zinc-300" title="Change avatar">
                <UserAvatar fullName={fullName || user.fullName} avatarUrl={avatarUrl} size="lg" />
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <FaPen aria-hidden="true" />
                </span>
                <input
                  className="hidden"
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void readAvatar(file);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
              <div className="min-w-0">
                <div className="text-sm font-medium text-zinc-900">@{username || user.username}</div>
                <div className="text-xs text-zinc-500">{user.role}</div>
                {avatarUrl ? (
                  <button
                    type="button"
                    disabled={savingAvatar}
                    className="mt-2 inline-flex cursor-pointer rounded-md border border-red-200 px-2 py-1 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 hover:text-red-800 hover:shadow-sm active:bg-red-100"
                    onClick={() => void saveAvatar(null)}
                  >
                    {savingAvatar ? "Removing..." : "Remove"}
                  </button>
                ) : null}
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <ProfileStatGroup
                title="Posts"
                stats={[
                  ["Week", profileStats?.posts.week ?? 0],
                  ["Month", profileStats?.posts.month ?? 0],
                  ["Year", profileStats?.posts.year ?? 0],
                ]}
              />
              <ProfileStatGroup
                title="Comments"
                stats={[
                  ["Week", profileStats?.comments.week ?? 0],
                  ["Month", profileStats?.comments.month ?? 0],
                  ["Year", profileStats?.comments.year ?? 0],
                ]}
              />
            </div>
          </div>

          <div className="grid gap-6 pt-5 lg:grid-cols-2 lg:divide-x lg:divide-zinc-100">
            <form
              className="lg:pr-6"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setSaved(false);
                setPasswordSaved(false);
                setSaving(true);
                try {
                  const data = await apiFetch<{ user: CurrentUser }>("/me", {
                    method: "PATCH",
                    json: { fullName, username, avatarUrl },
                  });
                  setUser(data.user);
                  setUsername(data.user.username);
                  setSaved(true);
                  window.dispatchEvent(new Event("profile-updated"));
                  router.refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "failed_to_save");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div className="text-sm font-medium text-zinc-900">Account details</div>
              <label className="mt-4 block">
                <span className="text-xs font-medium text-zinc-700">Full name</span>
                <input
                  className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </label>

              <label className="mt-4 block">
                <span className="text-xs font-medium text-zinc-700">Username</span>
                <input
                  className="mt-1 w-full rounded-md border border-zinc-200 px-3 py-2 text-sm"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  pattern="[a-zA-Z0-9_]{3,30}"
                  title="Use 3-30 letters, numbers, or underscores."
                  required
                />
              </label>

              {saved ? <div className="mt-3 text-sm text-green-700">Profile saved.</div> : null}

              <button
                disabled={saving}
                className="mt-5 w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save profile"}
              </button>
            </form>

            <form
              className="lg:pl-6"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setSaved(false);
                setPasswordSaved(false);
                setSavingPassword(true);
                try {
                  await apiFetch<{ user: CurrentUser }>("/me", {
                    method: "PATCH",
                    json: { fullName, username, avatarUrl, currentPassword, newPassword },
                  });
                  setCurrentPassword("");
                  setNewPassword("");
                  setPasswordSaved(true);
                } catch (err) {
                const message = err instanceof Error ? err.message : "failed_to_change_password";
                setError(
                  message === "invalid_current_password"
                    ? "The current password you entered is incorrect. Please check it and try again."
                    : message,
                );
                } finally {
                  setSavingPassword(false);
                }
              }}
            >
              <div className="text-sm font-medium text-zinc-900">Change password</div>

              <PasswordField
                label="Current password"
                value={currentPassword}
                onChange={setCurrentPassword}
                shown={showCurrentPassword}
                onToggleShown={() => setShowCurrentPassword((v) => !v)}
                autoComplete="current-password"
              />

              <PasswordField
                label="New password"
                value={newPassword}
                onChange={setNewPassword}
                shown={showNewPassword}
                onToggleShown={() => setShowNewPassword((v) => !v)}
                autoComplete="new-password"
                minLength={6}
              />

              {passwordSaved ? <div className="mt-3 text-sm text-green-700">Password changed.</div> : null}

              <button
                disabled={savingPassword}
                className="mt-5 w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {savingPassword ? "Changing..." : "Change password"}
              </button>
            </form>
          </div>
        </section>

        {error ? <div className="mt-3 text-sm text-red-600">{error}</div> : null}

        <div className="mt-8">
          <UserProfileDetails userId={user.id} showHeader={false} />
        </div>
      </main>
    </div>
  );
}

function ProfileStatGroup({ title, stats }: { title: string; stats: [string, number][] }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</div>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(([label, value]) => (
          <div key={label} className="min-w-14 text-center">
            <div className="text-lg font-semibold text-zinc-900">{value}</div>
            <div className="text-[11px] text-zinc-500">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  shown,
  onToggleShown,
  autoComplete,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  shown: boolean;
  onToggleShown: () => void;
  autoComplete: string;
  minLength?: number;
}) {
  return (
    <label className="mt-4 block">
      <span className="text-xs font-medium text-zinc-700">{label}</span>
      <span className="mt-1 flex overflow-hidden rounded-md border border-zinc-200 bg-white focus-within:border-zinc-400">
        <input
          className="min-w-0 flex-1 px-3 py-2 text-sm outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          required
        />
        <button
          type="button"
          className="inline-flex w-10 items-center justify-center text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
          onClick={onToggleShown}
          aria-label={shown ? "Hide password" : "Show password"}
          title={shown ? "Hide password" : "Show password"}
        >
          {shown ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
        </button>
      </span>
    </label>
  );
}
