"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "@/lib/api";

type Comment = {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; fullName: string; username: string };
  _count: { reactions: number };
  reactions: { id: string; emoji: string; userId: string }[];
};

type Post = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  author: { id: string; fullName: string; username: string };
  category: { id: string; name: string; color: string | null };
  comments: Comment[];
  _count: { reactions: number };
  reactions: { id: string; emoji: string; userId: string }[];
};

export default function PostPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [post, setPost] = useState<Post | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [meId, setMeId] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const { post } = await apiFetch<{ post: Post }>(`/posts/${id}`);
      setPost(post);
    } catch (err) {
      setError(err instanceof Error ? err.message : "failed_to_load");
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    apiFetch<{ user: { id: string } }>("/me")
      .then((r) => setMeId(r.user.id))
      .catch(() => setMeId(null));
  }, []);

  return (
    <div className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-3xl px-6 py-8">
        <div className="flex items-center justify-between">
          <Link href="/posts" className="text-sm font-medium text-zinc-900 underline">
            ← Back
          </Link>
          <Link href="/login" className="text-sm font-medium text-zinc-900 underline">
            Sign in
          </Link>
        </div>

        {error ? (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {post ? (
          <div className="mt-6 rounded-lg border border-zinc-200 bg-white shadow-sm">
            <div className="border-b border-zinc-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: `${post.category.color || "#e5e7eb"}22`,
                    color: post.category.color || "#111827",
                    border: `1px solid ${(post.category.color || "#e5e7eb") + "55"}`,
                  }}
                >
                  {post.category.name}
                </span>
                <h1 className="text-lg font-semibold tracking-tight text-zinc-900">{post.title}</h1>
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {post.author.fullName} · {new Date(post.createdAt).toLocaleString()}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <ReactionButton
                  emoji="👍"
                  active={!!meId && post.reactions.some((r) => r.emoji === "👍" && r.userId === meId)}
                  count={post.reactions.filter((r) => r.emoji === "👍").length}
                  onToggle={async () => {
                    await apiFetch("/reactions/toggle", {
                      method: "POST",
                      json: { targetType: "POST", postId: post.id, emoji: "👍" },
                    });
                    await load();
                  }}
                />
                <ReactionButton
                  emoji="❤️"
                  active={!!meId && post.reactions.some((r) => r.emoji === "❤️" && r.userId === meId)}
                  count={post.reactions.filter((r) => r.emoji === "❤️").length}
                  onToggle={async () => {
                    await apiFetch("/reactions/toggle", {
                      method: "POST",
                      json: { targetType: "POST", postId: post.id, emoji: "❤️" },
                    });
                    await load();
                  }}
                />
                <ReactionButton
                  emoji="😂"
                  active={!!meId && post.reactions.some((r) => r.emoji === "😂" && r.userId === meId)}
                  count={post.reactions.filter((r) => r.emoji === "😂").length}
                  onToggle={async () => {
                    await apiFetch("/reactions/toggle", {
                      method: "POST",
                      json: { targetType: "POST", postId: post.id, emoji: "😂" },
                    });
                    await load();
                  }}
                />
              </div>
            </div>

            <div className="prose prose-zinc max-w-none px-5 py-4 text-sm">
              <pre className="whitespace-pre-wrap font-sans">{post.content}</pre>
            </div>

            <div className="border-t border-zinc-100 px-5 py-4">
              <div className="text-sm font-medium text-zinc-800">Comments ({post.comments.length})</div>

              <form
                className="mt-3 flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSubmitting(true);
                  setError(null);
                  try {
                    await apiFetch(`/posts/${id}/comments`, {
                      method: "POST",
                      json: { content: comment },
                    });
                    setComment("");
                    await load();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "failed_to_comment");
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                <input
                  className="flex-1 rounded-md border border-zinc-200 px-3 py-2 text-sm"
                  placeholder="Write a comment…"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  required
                />
                <button
                  disabled={submitting}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                >
                  {submitting ? "…" : "Post"}
                </button>
              </form>

              <ul className="mt-4 space-y-3">
                {post.comments.map((c) => (
                  <li key={c.id} className="rounded-md border border-zinc-100 bg-zinc-50 px-3 py-2">
                    <div className="text-xs text-zinc-500">
                      {c.author.fullName} · {new Date(c.createdAt).toLocaleString()}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-900">{c.content}</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <ReactionButton
                        emoji="👍"
                        active={!!meId && c.reactions.some((r) => r.emoji === "👍" && r.userId === meId)}
                        count={c.reactions.filter((r) => r.emoji === "👍").length}
                        onToggle={async () => {
                          await apiFetch("/reactions/toggle", {
                            method: "POST",
                            json: { targetType: "COMMENT", commentId: c.id, emoji: "👍" },
                          });
                          await load();
                        }}
                      />
                      <ReactionButton
                        emoji="❤️"
                        active={!!meId && c.reactions.some((r) => r.emoji === "❤️" && r.userId === meId)}
                        count={c.reactions.filter((r) => r.emoji === "❤️").length}
                        onToggle={async () => {
                          await apiFetch("/reactions/toggle", {
                            method: "POST",
                            json: { targetType: "COMMENT", commentId: c.id, emoji: "❤️" },
                          });
                          await load();
                        }}
                      />
                      <ReactionButton
                        emoji="😂"
                        active={!!meId && c.reactions.some((r) => r.emoji === "😂" && r.userId === meId)}
                        count={c.reactions.filter((r) => r.emoji === "😂").length}
                        onToggle={async () => {
                          await apiFetch("/reactions/toggle", {
                            method: "POST",
                            json: { targetType: "COMMENT", commentId: c.id, emoji: "😂" },
                          });
                          await load();
                        }}
                      />
                    </div>
                  </li>
                ))}
                {post.comments.length === 0 ? (
                  <li className="text-sm text-zinc-500">No comments yet.</li>
                ) : null}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ReactionButton({
  emoji,
  count,
  active,
  onToggle,
}: {
  emoji: string;
  count: number;
  active: boolean;
  onToggle: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className={[
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium",
        active ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-800",
        busy ? "opacity-60" : "hover:bg-zinc-50",
      ].join(" ")}
      onClick={async () => {
        setBusy(true);
        try {
          await onToggle();
        } finally {
          setBusy(false);
        }
      }}
      title="Toggle reaction"
    >
      <span className="text-sm leading-none">{emoji}</span>
      <span>{count}</span>
    </button>
  );
}

