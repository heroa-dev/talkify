"use client";

import { useEffect, useState } from "react";
import { apiFetch, downloadFile } from "@/lib/api";
import UserAvatar from "@/components/UserAvatar";
import UserWeeklyMedals from "@/components/UserWeeklyMedals";
import { FaStar } from "react-icons/fa6";
import PostDrawer from "@/app/posts/PostDrawer";

type Category = { id: string; name: string; color: string | null };

type ProfileData = {
  user: {
    id: string;
    fullName: string;
    username: string;
    role: "USER" | "ADMIN";
    avatarUrl?: string | null;
    createdAt: string;
  };
  stats: {
    posts: { total: number; week: number; month: number; year: number };
    comments: { total: number; week: number; month: number; year: number };
  };
  posts: {
    id: string;
    title: string;
    content: string;
    createdAt: string;
    updatedAt: string;
    category: { id: string; name: string; color: string | null };
    _count: { comments: number; reactions: number };
  }[];
  comments: {
    id: string;
    content: string;
    createdAt: string;
    post: { id: string; title: string };
    _count: { reactions: number };
  }[];
  favorites?: {
    id: string;
    createdAt: string;
    post: {
      id: string;
      title: string;
      content: string;
      createdAt: string;
      updatedAt: string;
      category: { id: string; name: string; color: string | null };
      author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
      _count: { comments: number; reactions: number };
    };
  }[];
};

type TabId = "favorites" | "posts" | "comments";

export default function UserProfileDetails({ userId, showHeader = true }: { userId: string; showHeader?: boolean }) {
  const [data, setData] = useState<ProfileData | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("favorites");
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exporting, setExporting] = useState<"all" | "favorites" | null>(null);

  async function refreshProfile() {
    const result = await apiFetch<ProfileData>(`/users/${userId}/profile`);
    setData(result);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setError(null);
      try {
        const [result, categoryResult] = await Promise.all([
          apiFetch<ProfileData>(`/users/${userId}/profile`),
          apiFetch<{ categories: Category[] }>("/categories"),
        ]);
        if (!cancelled) setData(result);
        if (!cancelled) setCategories(categoryResult.categories);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "failed_to_load_profile");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (error) return <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>;
  if (!data) return <div className="text-sm text-zinc-600">Loading profile...</div>;

  const tabs: { id: TabId; label: string; count: number }[] = [
    ...(data.favorites ? [{ id: "favorites" as const, label: "Favorites", count: data.favorites.length }] : []),
    { id: "posts", label: "Posts", count: data.stats.posts.total },
    { id: "comments", label: "Comments", count: data.stats.comments.total },
  ];
  const selectedTab = tabs.some((tab) => tab.id === activeTab) ? activeTab : tabs[0].id;

  function openPost(postId: string) {
    setSelectedPostId(postId);
    setDrawerOpen(true);
  }

  return (
    <>
    <div className="space-y-6">
      {showHeader ? (
        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <UserAvatar fullName={data.user.fullName} avatarUrl={data.user.avatarUrl} size="lg" />
              <div className="min-w-0">
                <h1 className="truncate text-xl font-semibold tracking-tight text-zinc-900">{data.user.fullName}</h1>
                <div className="mt-1 text-sm text-zinc-500">
                  @{data.user.username} · {data.user.role} · Joined {new Date(data.user.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <ProfileStatGroup
                title="Posts"
                stats={[
                  ["Week", data.stats.posts.week],
                  ["Month", data.stats.posts.month],
                  ["Year", data.stats.posts.year],
                ]}
              />
              <ProfileStatGroup
                title="Comments"
                stats={[
                  ["Week", data.stats.comments.week],
                  ["Month", data.stats.comments.month],
                  ["Year", data.stats.comments.year],
                ]}
              />
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 p-1">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={[
                  "rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  selectedTab === tab.id
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
                ].join(" ")}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                <span className="ml-2 text-xs opacity-70">{tab.count}</span>
              </button>
            ))}
          </div>
          {data.favorites ? (
            <div className="flex gap-2 px-1">
              <ExportButton
                label={exporting === "all" ? "Exporting..." : "Export all PDF"}
                disabled={!!exporting}
                onClick={async () => {
                  setExporting("all");
                  try {
                    await downloadFile("/export/all-posts.pdf", "all-posts.pdf");
                  } finally {
                    setExporting(null);
                  }
                }}
              />
              <ExportButton
                label={exporting === "favorites" ? "Exporting..." : "Export favorites PDF"}
                disabled={!!exporting}
                onClick={async () => {
                  setExporting("favorites");
                  try {
                    await downloadFile("/export/favorite-posts.pdf", "favorite-posts.pdf");
                  } finally {
                    setExporting(null);
                  }
                }}
              />
            </div>
          ) : null}
        </div>

        {selectedTab === "favorites" && data.favorites ? (
          <ul className="divide-y divide-zinc-100">
            {data.favorites.map((favorite) => (
              <li key={favorite.id} className="px-4 py-3 hover:bg-zinc-50">
                <button type="button" className="block w-full text-left" onClick={() => openPost(favorite.post.id)}>
                  <div className="flex items-center gap-2">
                    <FaStar aria-hidden="true" className="text-amber-500" />
                    <PostBadge category={favorite.post.category} />
                    <span className="truncate text-sm font-medium text-zinc-900">{favorite.post.title}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-sm text-zinc-600">
                    {stripHtml(favorite.post.content) || "No description"}
                  </div>
                  <div className="mt-2 text-xs text-zinc-500">
                    Saved {new Date(favorite.createdAt).toLocaleDateString()} · {favorite.post.author.fullName}{" "}
                    <UserWeeklyMedals userId={favorite.post.author.id} /> ·{" "}
                    {favorite.post._count.comments} comments
                  </div>
                </button>
              </li>
            ))}
            {data.favorites.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-zinc-500">No favorite posts yet.</li>
            ) : null}
          </ul>
        ) : null}

        {selectedTab === "posts" ? (
        <ul className="divide-y divide-zinc-100">
          {data.posts.map((post) => (
            <li key={post.id} className="px-4 py-3 hover:bg-zinc-50">
              <button type="button" className="block w-full text-left" onClick={() => openPost(post.id)}>
                <div className="flex items-center gap-2">
                  <PostBadge category={post.category} />
                  <span className="truncate text-sm font-medium text-zinc-900">{post.title}</span>
                </div>
                <div className="mt-1 line-clamp-2 text-sm text-zinc-600">{stripHtml(post.content) || "No description"}</div>
                <div className="mt-2 text-xs text-zinc-500">
                  {new Date(post.createdAt).toLocaleString()} · {post._count.comments} comments · {post._count.reactions} reactions
                </div>
              </button>
            </li>
          ))}
          {data.posts.length === 0 ? <li className="px-4 py-8 text-center text-sm text-zinc-500">No posts yet.</li> : null}
        </ul>
        ) : null}

        {selectedTab === "comments" ? (
        <ul className="divide-y divide-zinc-100">
          {data.comments.map((comment) => (
            <li key={comment.id} className="px-4 py-3 hover:bg-zinc-50">
              <button type="button" className="block w-full text-left" onClick={() => openPost(comment.post.id)}>
                <div className="text-xs font-medium text-zinc-500">On {comment.post.title}</div>
                <div className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-zinc-900">{comment.content}</div>
                <div className="mt-2 text-xs text-zinc-500">
                  {new Date(comment.createdAt).toLocaleString()} · {comment._count.reactions} reactions
                </div>
              </button>
            </li>
          ))}
          {data.comments.length === 0 ? <li className="px-4 py-8 text-center text-sm text-zinc-500">No comments yet.</li> : null}
        </ul>
        ) : null}
      </section>
    </div>
    <PostDrawer
      open={drawerOpen}
      postId={selectedPostId}
      categories={categories}
      onClose={() => setDrawerOpen(false)}
      onChanged={refreshProfile}
    />
    </>
  );
}

function ExportButton({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled: boolean;
  onClick: () => Promise<void>;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60"
      onClick={() => void onClick()}
    >
      {label}
    </button>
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

function PostBadge({ category }: { category: { name: string; color: string | null } }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
      style={{
        backgroundColor: `${category.color || "#e5e7eb"}22`,
        color: category.color || "#111827",
        border: `1px solid ${(category.color || "#e5e7eb") + "55"}`,
      }}
    >
      {category.name}
    </span>
  );
}

function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}
