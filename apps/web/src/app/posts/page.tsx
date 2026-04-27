"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import PostDrawer from "@/app/posts/PostDrawer";
import UserAvatar from "@/components/UserAvatar";
import UserWeeklyMedals from "@/components/UserWeeklyMedals";
import { FaComments, FaMagnifyingGlass, FaPlus, FaRotateLeft, FaSliders, FaSort } from "react-icons/fa6";

type Category = { id: string; name: string; color: string | null };
type PostListItem = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
  category: { id: string; name: string; color: string | null };
  _count: { comments: number; reactions: number };
};

type SearchField = "all" | "title" | "description" | "author";
type DateField = "createdAt" | "updatedAt";
type SortBy = "createdDesc" | "createdAsc" | "updatedDesc" | "updatedAsc" | "titleAsc" | "authorAsc" | "commentsDesc";

export default function PostsPage() {
  const [posts, setPosts] = useState<PostListItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchField, setSearchField] = useState<SearchField>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateField, setDateField] = useState<DateField>("createdAt");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("updatedDesc");
  const [activePanel, setActivePanel] = useState<"filter" | "sort" | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    setError(null);
    try {
      const [{ posts }, { categories }] = await Promise.all([
        apiFetch<{ posts: PostListItem[] }>("/posts"),
        apiFetch<{ categories: Category[] }>("/categories"),
      ]);
      setPosts(posts);
      setCategories(categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed_to_load");
    }
  }

  const visiblePosts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const from = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const to = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    return posts
      .filter((post) => {
        if (categoryFilter !== "all" && post.category.id !== categoryFilter) return false;

        const dateValue = new Date(post[dateField]).getTime();
        if (from !== null && dateValue < from) return false;
        if (to !== null && dateValue > to) return false;

        if (!normalizedQuery) return true;
        const description = stripHtml(post.content).toLowerCase();
        const author = `${post.author.fullName} ${post.author.username}`.toLowerCase();
        const title = post.title.toLowerCase();

        if (searchField === "title") return title.includes(normalizedQuery);
        if (searchField === "description") return description.includes(normalizedQuery);
        if (searchField === "author") return author.includes(normalizedQuery);
        return title.includes(normalizedQuery) || description.includes(normalizedQuery) || author.includes(normalizedQuery);
      })
      .sort((a, b) => {
        if (sortBy === "createdAsc") return dateSort(a.createdAt, b.createdAt, "asc");
        if (sortBy === "createdDesc") return dateSort(a.createdAt, b.createdAt, "desc");
        if (sortBy === "updatedAsc") return dateSort(a.updatedAt, b.updatedAt, "asc");
        if (sortBy === "updatedDesc") return dateSort(a.updatedAt, b.updatedAt, "desc");
        if (sortBy === "titleAsc") return a.title.localeCompare(b.title);
        if (sortBy === "authorAsc") return a.author.fullName.localeCompare(b.author.fullName);
        return b._count.comments - a._count.comments;
      });
  }, [categoryFilter, dateField, fromDate, posts, query, searchField, sortBy, toDate]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (toolbarRef.current?.contains(target)) return;
      setActivePanel(null);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-6xl px-6 py-6">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Posts</h1>
            <p className="mt-1 text-sm text-zinc-600">Tickets/list view. Select a post to open the side panel.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
              onClick={() => {
                setSelectedPostId(null);
                setDrawerOpen(true);
              }}
            >
              <span className="inline-flex items-center gap-2">
                <FaPlus aria-hidden="true" />
                Create
              </span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div ref={toolbarRef} className="relative mt-6 rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-sm">
          <div className="flex items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-zinc-500 transition-colors focus-within:bg-zinc-50 focus-within:text-zinc-900">
              <FaMagnifyingGlass aria-hidden="true" className="text-xs" />
              <input
                className="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            <button
              type="button"
              className={[
                "rounded-md px-2.5 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900",
                activePanel === "filter" ? "bg-zinc-100 text-zinc-900" : "",
                categoryFilter !== "all" || fromDate || toDate || searchField !== "all" ? "font-medium text-zinc-900" : "",
              ].join(" ")}
              onClick={() => setActivePanel((panel) => (panel === "filter" ? null : "filter"))}
            >
              <span className="inline-flex items-center gap-2">
                <FaSliders aria-hidden="true" className="text-xs" />
                Filter
              </span>
            </button>
            <button
              type="button"
              className={[
                "rounded-md px-2.5 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900",
                activePanel === "sort" ? "bg-zinc-100 text-zinc-900" : "",
                sortBy !== "updatedDesc" ? "font-medium text-zinc-900" : "",
              ].join(" ")}
              onClick={() => setActivePanel((panel) => (panel === "sort" ? null : "sort"))}
            >
              <span className="inline-flex items-center gap-2">
                <FaSort aria-hidden="true" className="text-xs" />
                Sort
              </span>
            </button>
            <button
              type="button"
              className="rounded-md px-2.5 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
              onClick={() => {
                setQuery("");
                setSearchField("all");
                setCategoryFilter("all");
                setDateField("createdAt");
                setFromDate("");
                setToDate("");
                setSortBy("updatedDesc");
                setActivePanel(null);
              }}
            >
              <span className="inline-flex items-center gap-2">
                <FaRotateLeft aria-hidden="true" className="text-xs" />
                Reset
              </span>
            </button>
          </div>

          {activePanel === "filter" ? (
            <div className="absolute right-0 top-full z-30 mt-2 w-80 rounded-lg border border-zinc-200 bg-white p-3 shadow-xl">
              <div className="space-y-3">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-500">Search in</span>
                  <select
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm outline-none transition-colors focus:border-zinc-400"
                    value={searchField}
                    onChange={(e) => setSearchField(e.target.value as SearchField)}
                  >
                    <option value="all">All fields</option>
                    <option value="title">Title</option>
                    <option value="description">Description</option>
                    <option value="author">Author</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-zinc-500">Type</span>
                  <select
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm outline-none transition-colors focus:border-zinc-400"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All types</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-xs font-medium text-zinc-500">Date</span>
                    <select
                      className="mt-1 w-full rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm outline-none transition-colors focus:border-zinc-400"
                      value={dateField}
                      onChange={(e) => setDateField(e.target.value as DateField)}
                    >
                      <option value="createdAt">Created</option>
                      <option value="updatedAt">Updated</option>
                    </select>
                  </label>
                  <div />
                  <label className="block">
                    <span className="text-xs font-medium text-zinc-500">From</span>
                    <input
                      className="mt-1 w-full rounded-md border border-zinc-200 px-2 py-1.5 text-sm outline-none transition-colors focus:border-zinc-400"
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-zinc-500">To</span>
                    <input
                      className="mt-1 w-full rounded-md border border-zinc-200 px-2 py-1.5 text-sm outline-none transition-colors focus:border-zinc-400"
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                    />
                  </label>
                </div>
              </div>
            </div>
          ) : null}

          {activePanel === "sort" ? (
            <div className="absolute right-0 top-full z-30 mt-2 w-56 overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 shadow-xl">
              {[
                ["updatedDesc", "Updated newest"],
                ["updatedAsc", "Updated oldest"],
                ["createdDesc", "Created newest"],
                ["createdAsc", "Created oldest"],
                ["titleAsc", "Title A-Z"],
                ["authorAsc", "Author A-Z"],
                ["commentsDesc", "Most comments"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={[
                    "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-zinc-100",
                    sortBy === value ? "bg-zinc-100 text-zinc-900" : "text-zinc-600",
                  ].join(" ")}
                  onClick={() => {
                    setSortBy(value as SortBy);
                    setActivePanel(null);
                  }}
                >
                  <span>{label}</span>
                  {sortBy === value ? <span className="text-zinc-500">✓</span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-4 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] table-auto text-left text-sm">
              <thead className="bg-zinc-50 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="w-full px-3 py-2">Title</th>
                  <th className="whitespace-nowrap px-3 py-2">Author</th>
                  <th className="whitespace-nowrap px-3 py-2">Created</th>
                  <th className="whitespace-nowrap px-3 py-2">Updated</th>
                  <th className="whitespace-nowrap px-3 py-2" aria-label="Comments" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {visiblePosts.map((p) => (
                  <tr
                    key={p.id}
                    className="cursor-pointer hover:bg-zinc-50"
                    onClick={() => {
                      setSelectedPostId(p.id);
                      setDrawerOpen(true);
                    }}
                  >
                    <td className="max-w-0 px-3 py-2">
                      <div className="truncate font-medium text-zinc-900">{p.title}</div>
                    </td>
                    <td className="w-1 whitespace-nowrap px-3 py-2">
                      <div className="flex items-center gap-2 text-xs text-zinc-600" title={p.author.fullName}>
                        <UserAvatar fullName={p.author.fullName} avatarUrl={p.author.avatarUrl} />
                        <span>{p.author.fullName}</span>
                        <UserWeeklyMedals userId={p.author.id} />
                      </div>
                    </td>
                    <td className="w-1 whitespace-nowrap px-3 py-2 text-xs text-zinc-500">{formatDate(p.createdAt)}</td>
                    <td className="w-1 whitespace-nowrap px-3 py-2 text-xs text-zinc-500">{formatDate(p.updatedAt)}</td>
                    <td className="w-1 whitespace-nowrap px-3 py-2 text-right text-xs text-zinc-600">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <FaComments aria-hidden="true" />
                        {p._count.comments}
                      </span>
                    </td>
                  </tr>
                ))}
                {visiblePosts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No matching posts.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <PostDrawer
          open={drawerOpen}
          postId={selectedPostId}
          categories={categories}
          onClose={() => setDrawerOpen(false)}
          onChanged={load}
        />
      </div>
    </div>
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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString();
}

function dateSort(a: string, b: string, direction: "asc" | "desc") {
  const diff = new Date(a).getTime() - new Date(b).getTime();
  return direction === "asc" ? diff : -diff;
}

