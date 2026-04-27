"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Drawer from "@/components/Drawer";
import { apiFetch } from "@/lib/api";
import EmojiPicker from "@/components/EmojiPicker";
import RichTextEditor from "@/components/RichTextEditor";
import UserAvatar from "@/components/UserAvatar";
import UserWeeklyMedals from "@/components/UserWeeklyMedals";
import { FaEllipsisVertical, FaFloppyDisk, FaPen, FaPlus, FaRegCommentDots, FaRegFaceSmile, FaReply, FaStar, FaTrash, FaXmark } from "react-icons/fa6";

type Category = { id: string; name: string; color: string | null };
type Comment = {
  id: string;
  parentId: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
  _count: { reactions: number };
  reactions: { id: string; emoji: string; userId: string }[];
};

type Reaction = { id: string; emoji: string; userId: string };

type Post = {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
  category: { id: string; name: string; color: string | null };
  reactions: Reaction[];
  comments: Comment[];
  isFavorited: boolean;
  favoriteCount: number;
};

export default function PostDrawer({
  open,
  postId,
  categories,
  onClose,
  onChanged,
}: {
  open: boolean;
  postId: string | null;
  categories: Category[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [meId, setMeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [post, setPost] = useState<Post | null>(null);
  const [mode, setMode] = useState<"view" | "edit" | "create">(postId ? "view" : "create");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("");

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId],
  );

  async function loadMe() {
    try {
      const { user } = await apiFetch<{ user: { id: string } }>("/me");
      setMeId(user.id);
    } catch {
      setMeId(null);
    }
  }

  async function loadPost(id: string) {
    setLoading(true);
    setError(null);
    try {
      const { post } = await apiFetch<{ post: Post }>(`/posts/${id}`);
      setPost(post);
      setTitle(post.title);
      setContent(post.content);
      setCategoryId(post.category.id);
      setMode("view");
    } catch (e) {
      setError(e instanceof Error ? e.message : "failed_to_load");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMe();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (postId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadPost(postId);
    } else {
      setPost(null);
      setTitle("");
      setContent("");
      setCategoryId(categories[0]?.id || "");
      setMode("create");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, postId]);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={postId ? (mode === "edit" ? "Edit post" : "Post") : "Create post"}
    >
      <div className="p-4">
        {error ? (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        {loading ? <div className="text-sm text-zinc-600">Loading…</div> : null}

        {mode === "create" ? (
          <form
            className="mx-auto max-w-4xl"
            onSubmit={async (e) => {
              e.preventDefault();
              setLoading(true);
              setError(null);
              try {
                await apiFetch("/posts", {
                  method: "POST",
                  json: { title, content, categoryId },
                });
                await onChanged();
                onClose();
              } catch (e2) {
                setError(e2 instanceof Error ? e2.message : "failed_to_create");
              } finally {
                setLoading(false);
              }
            }}
          >
            <div className="border-b border-zinc-100 pb-4">
              <FieldTitle title={title} setTitle={setTitle} />
              <div className="mt-3 flex items-center gap-2 text-sm text-zinc-500">
                <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">Type</span>
                <FieldType
                  categories={categories}
                  categoryId={categoryId}
                  setCategoryId={setCategoryId}
                  selectedCategory={selectedCategory}
                />
              </div>
            </div>
            <div className="pt-3">
              <FieldContent content={content} setContent={setContent} />
            </div>
            <div className="sticky bottom-0 -mx-4 border-t border-zinc-100 bg-white/95 px-4 py-3 backdrop-blur">
              <button
                disabled={loading}
                className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm disabled:opacity-60"
              >
                <span className="inline-flex items-center justify-center gap-2">
                  <FaPlus aria-hidden="true" />
                  Create post
                </span>
              </button>
            </div>
          </form>
        ) : null}

        {post && mode !== "create" ? (
          <>
            {mode === "view" ? (
              <div className="sticky top-0 z-20 -mx-4 -mt-4 flex items-start justify-between gap-3 border-b border-zinc-100 bg-white/95 px-4 py-3 shadow-sm backdrop-blur transition-shadow">
                <div className="min-w-0">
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
                    <div className="truncate text-lg font-semibold text-zinc-900">{post.title}</div>
                  </div>
                  <Link
                    href={`/users/${post.author.id}`}
                    className="mt-1 flex w-fit items-center gap-2 text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    <UserAvatar fullName={post.author.fullName} avatarUrl={post.author.avatarUrl} />
                    <span>{post.author.fullName}</span>
                    <UserWeeklyMedals userId={post.author.id} />
                    <span>· {new Date(post.createdAt).toLocaleString()}</span>
                  </Link>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={[
                      "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-zinc-50",
                      post.isFavorited
                        ? "border-amber-200 bg-amber-50 text-amber-700"
                        : "border-zinc-200 bg-white text-zinc-700",
                    ].join(" ")}
                    onClick={async () => {
                      await apiFetch(`/posts/${post.id}/favorite/toggle`, { method: "POST" });
                      await loadPost(post.id);
                      await onChanged();
                    }}
                    title={post.isFavorited ? "Remove from favorites" : "Save to favorites"}
                  >
                    <span className="inline-flex items-center gap-2">
                      <FaStar aria-hidden="true" />
                      {post.favoriteCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"
                    onClick={() => setMode("edit")}
                  >
                    <span className="inline-flex items-center gap-2">
                      <FaPen aria-hidden="true" />
                      Edit
                    </span>
                  </button>
                </div>
              </div>
            ) : null}

            {mode === "edit" ? (
              <form
                className="mx-auto max-w-4xl"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setLoading(true);
                  setError(null);
                  try {
                    await apiFetch(`/posts/${post.id}`, {
                      method: "PUT",
                      json: { title, content, categoryId },
                    });
                    await onChanged();
                    await loadPost(post.id);
                  } catch (e2) {
                    setError(e2 instanceof Error ? e2.message : "failed_to_update");
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                <div className="border-b border-zinc-100 pb-4">
                  <FieldTitle title={title} setTitle={setTitle} />
                  <div className="mt-3 flex items-center gap-2 text-sm text-zinc-500">
                    <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">Type</span>
                    <FieldType
                      categories={categories}
                      categoryId={categoryId}
                      setCategoryId={setCategoryId}
                      selectedCategory={selectedCategory}
                    />
                  </div>
                </div>
                <div className="pt-3">
                  <FieldContent content={content} setContent={setContent} />
                </div>
                <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-zinc-100 bg-white/95 px-4 py-3 backdrop-blur">
                  <button
                    disabled={loading}
                    className="flex-1 rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm disabled:opacity-60"
                  >
                    <span className="inline-flex items-center justify-center gap-2">
                      <FaFloppyDisk aria-hidden="true" />
                      Save
                    </span>
                  </button>
                  <button
                    type="button"
                    className="rounded-md border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium hover:bg-zinc-50"
                    onClick={() => {
                      setTitle(post.title);
                      setContent(post.content);
                      setCategoryId(post.category.id);
                      setMode("view");
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <FaXmark aria-hidden="true" />
                      Cancel
                    </span>
                  </button>
                </div>
              </form>
            ) : null}

            {mode === "view" ? (
              <>
                <div className="prose prose-zinc mt-4 max-w-none text-sm">
                  <div dangerouslySetInnerHTML={{ __html: post.content }} />
                </div>

                <div className="mt-4 border-t border-zinc-100 pt-4">
                  <div className="text-sm font-medium text-zinc-800">Reactions</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {getReactionItems(post.reactions, meId).map(({ emoji, count, active }) => (
                      <ReactionButton
                        key={emoji}
                        emoji={emoji}
                        active={active}
                        count={count}
                        onToggle={async () => {
                          await apiFetch("/reactions/toggle", {
                            method: "POST",
                            json: { targetType: "POST", postId: post.id, emoji },
                          });
                          await loadPost(post.id);
                        }}
                      />
                    ))}
                    <MoreEmojiButton
                      onPick={async (emoji) => {
                        await apiFetch("/reactions/toggle", {
                          method: "POST",
                          json: { targetType: "POST", postId: post.id, emoji },
                        });
                        await loadPost(post.id);
                      }}
                    />
                  </div>
                </div>

                <CommentsBlock
                  post={post}
                  meId={meId}
                  onChanged={async () => loadPost(post.id)}
                />
              </>
            ) : null}
          </>
        ) : null}
      </div>
    </Drawer>
  );
}

function FieldType({
  categories,
  categoryId,
  setCategoryId,
  selectedCategory,
}: {
  categories: Category[];
  categoryId: string;
  setCategoryId: (v: string) => void;
  selectedCategory: Category | null;
}) {
  return (
    <label className="block">
      <select
        className="rounded-md border border-transparent bg-zinc-50 px-2 py-1 text-sm text-zinc-700 outline-none hover:bg-zinc-100 focus:bg-white focus:ring-2 focus:ring-zinc-100"
        value={categoryId}
        onChange={(e) => setCategoryId(e.target.value)}
        required
      >
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {selectedCategory?.color ? null : null}
    </label>
  );
}

function FieldTitle({ title, setTitle }: { title: string; setTitle: (v: string) => void }) {
  return (
    <label className="block">
      <input
        className="w-full border-0 bg-transparent px-0 py-2 text-4xl font-bold tracking-tight text-zinc-900 outline-none placeholder:text-zinc-300"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Untitled"
        required
      />
    </label>
  );
}

function FieldContent({
  content,
  setContent,
}: {
  content: string;
  setContent: (v: string) => void;
}) {
  return (
    <label className="block">
      <RichTextEditor value={content} onChange={setContent} />
    </label>
  );
}

function CommentsBlock({
  post,
  meId,
  onChanged,
}: {
  post: Post;
  meId: string | null;
  onChanged: () => Promise<void>;
}) {
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const threads = useMemo(() => {
    const byParent = new Map<string | null, Comment[]>();
    for (const c of post.comments) {
      const k = c.parentId ?? null;
      const arr = byParent.get(k) || [];
      arr.push(c);
      byParent.set(k, arr);
    }
    return byParent;
  }, [post.comments]);

  const roots = threads.get(null) || [];

  async function submitComment(parentId?: string) {
    const content = parentId ? reply : comment;
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch(`/posts/${post.id}/comments`, {
        method: "POST",
        json: { content, parentId },
      });
      if (parentId) {
        setReply("");
        setReplyTo(null);
      } else {
        setComment("");
      }
      await onChanged();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-6 border-t border-zinc-100 pt-4">
      <div className="inline-flex items-center gap-2 text-sm font-medium text-zinc-800">
        <FaRegCommentDots aria-hidden="true" />
        Comments ({post.comments.length})
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          await submitComment();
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
        {roots.map((c) => (
          <CommentThreadItem
            key={c.id}
            comment={c}
            threads={threads}
            meId={meId}
            onChanged={onChanged}
            onReply={(id) => setReplyTo(id)}
            activeReplyId={replyTo}
            reply={reply}
            setReply={setReply}
            submittingReply={submitting}
            onSubmitReply={submitComment}
            onCancelReply={() => {
              setReplyTo(null);
              setReply("");
            }}
            depth={0}
          />
        ))}
        {roots.length === 0 ? <li className="text-sm text-zinc-500">No comments yet.</li> : null}
      </ul>
    </div>
  );
}

function CommentThreadItem({
  comment,
  threads,
  meId,
  onChanged,
  onReply,
  activeReplyId,
  reply,
  setReply,
  submittingReply,
  onSubmitReply,
  onCancelReply,
  depth,
}: {
  comment: Comment;
  threads: Map<string | null, Comment[]>;
  meId: string | null;
  onChanged: () => Promise<void>;
  onReply: (id: string) => void;
  activeReplyId: string | null;
  reply: string;
  setReply: (v: string) => void;
  submittingReply: boolean;
  onSubmitReply: (parentId: string) => Promise<void>;
  onCancelReply: () => void;
  depth: number;
}) {
  const replies = threads.get(comment.id) || [];
  return (
    <li className={[
      "rounded-md border border-zinc-100 px-3 py-2",
      depth === 0 ? "bg-zinc-50" : "bg-white",
    ].join(" ")}>
      <CommentItem comment={comment} meId={meId} onChanged={onChanged} onReply={onReply} />
      {activeReplyId === comment.id ? (
        <ReplyForm
          authorName={comment.author.fullName}
          value={reply}
          submitting={submittingReply}
          onChange={setReply}
          onSubmit={() => onSubmitReply(comment.id)}
          onCancel={onCancelReply}
        />
      ) : null}
      {replies.length > 0 ? (
        <ul className="mt-3 space-y-2 border-l border-zinc-200 pl-3">
          {replies.map((child) => (
            <CommentThreadItem
              key={child.id}
              comment={child}
              threads={threads}
              meId={meId}
              onChanged={onChanged}
              onReply={onReply}
              activeReplyId={activeReplyId}
              reply={reply}
              setReply={setReply}
              submittingReply={submittingReply}
              onSubmitReply={onSubmitReply}
              onCancelReply={onCancelReply}
              depth={depth + 1}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function ReplyForm({
  authorName,
  value,
  submitting,
  onChange,
  onSubmit,
  onCancel,
}: {
  authorName: string;
  value: string;
  submitting: boolean;
  onChange: (v: string) => void;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <form
      className="mt-3 rounded-md border border-zinc-200 bg-white p-2"
      onSubmit={async (e) => {
        e.preventDefault();
        await onSubmit();
      }}
    >
      <div className="mb-2 text-xs text-zinc-500">Replying to {authorName}</div>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded-md border border-zinc-200 px-3 py-2 text-sm"
          placeholder="Write a reply..."
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus
          required
        />
        <button
          disabled={submitting}
          className="rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          <span className="inline-flex items-center gap-2">
            <FaReply aria-hidden="true" />
            {submitting ? "..." : "Reply"}
          </span>
        </button>
        <button
          type="button"
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
          onClick={onCancel}
        >
          <span className="inline-flex items-center gap-2">
            <FaXmark aria-hidden="true" />
            Cancel
          </span>
        </button>
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  meId,
  onChanged,
  onReply,
}: {
  comment: Comment;
  meId: string | null;
  onChanged: () => Promise<void>;
  onReply: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const canManage = meId === comment.author.id;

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

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/users/${comment.author.id}`}
          className="flex items-center gap-2 text-xs text-zinc-500 hover:text-zinc-900"
        >
          <UserAvatar fullName={comment.author.fullName} avatarUrl={comment.author.avatarUrl} />
          <span>{comment.author.fullName}</span>
          <UserWeeklyMedals userId={comment.author.id} />
          <span>· {new Date(comment.createdAt).toLocaleString()}</span>
        </Link>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
            aria-label="Comment actions"
            title="Comment actions"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <FaEllipsisVertical aria-hidden="true" className="text-xs" />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 top-full z-30 mt-1 w-36 overflow-hidden rounded-lg border border-zinc-200 bg-white p-1 text-xs shadow-lg">
              {canManage ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-zinc-700 hover:bg-zinc-100"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditContent(comment.content);
                    setEditing(true);
                  }}
                >
                  <FaPen aria-hidden="true" />
                  Edit
                </button>
              ) : null}
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-zinc-700 hover:bg-zinc-100"
                onClick={() => {
                  setMenuOpen(false);
                  onReply(comment.id);
                }}
              >
                <FaReply aria-hidden="true" />
                Reply
              </button>
              {canManage ? (
                <button
                  type="button"
                  disabled={deleting}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-red-700 hover:bg-red-50 disabled:opacity-60"
                  onClick={async () => {
                    setMenuOpen(false);
                    if (!window.confirm("Delete this comment? Replies will be deleted too.")) return;
                    setDeleting(true);
                    try {
                      await apiFetch(`/comments/${comment.id}`, { method: "DELETE" });
                      await onChanged();
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  <FaTrash aria-hidden="true" />
                  Delete
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      {editing ? (
        <form
          className="mt-2 rounded-md border border-zinc-200 bg-white p-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editContent.trim()) return;
            setSaving(true);
            try {
              await apiFetch(`/comments/${comment.id}`, {
                method: "PUT",
                json: { content: editContent },
              });
              setEditing(false);
              await onChanged();
            } finally {
              setSaving(false);
            }
          }}
        >
          <textarea
            className="min-h-20 w-full resize-y rounded-md border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-zinc-400"
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            autoFocus
            required
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50"
              onClick={() => {
                setEditContent(comment.content);
                setEditing(false);
              }}
            >
              <span className="inline-flex items-center gap-1.5">
                <FaXmark aria-hidden="true" />
                Cancel
              </span>
            </button>
            <button
              disabled={saving}
              className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-60"
            >
              <span className="inline-flex items-center gap-1.5">
                <FaFloppyDisk aria-hidden="true" />
                {saving ? "Saving..." : "Save"}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-1 whitespace-pre-wrap text-sm text-zinc-900">{comment.content}</div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {getReactionItems(comment.reactions, meId).map(({ emoji, count, active }) => (
          <ReactionButton
            key={emoji}
            emoji={emoji}
            active={active}
            count={count}
            onToggle={async () => {
              await apiFetch("/reactions/toggle", {
                method: "POST",
                json: { targetType: "COMMENT", commentId: comment.id, emoji },
              });
              await onChanged();
            }}
          />
        ))}
        <MoreEmojiButton
          onPick={async (emoji) => {
            await apiFetch("/reactions/toggle", {
              method: "POST",
              json: { targetType: "COMMENT", commentId: comment.id, emoji },
            });
            await onChanged();
          }}
        />
      </div>
    </>
  );
}

function getReactionItems(reactions: Reaction[], meId: string | null) {
  const byEmoji = new Map<string, { emoji: string; count: number; active: boolean }>();
  for (const reaction of reactions) {
    const item = byEmoji.get(reaction.emoji) || { emoji: reaction.emoji, count: 0, active: false };
    item.count += 1;
    item.active = item.active || (!!meId && reaction.userId === meId);
    byEmoji.set(reaction.emoji, item);
  }
  return [...byEmoji.values()].sort((a, b) => b.count - a.count || a.emoji.localeCompare(b.emoji));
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
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        active
          ? "border-amber-300 bg-amber-100 text-amber-900 ring-1 ring-amber-200"
          : "border-zinc-200 bg-white text-zinc-800",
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
      <span className={["text-sm leading-none", active ? "drop-shadow-sm" : ""].join(" ")}>{emoji}</span>
      <span>{count}</span>
    </button>
  );
}

function MoreEmojiButton({ onPick }: { onPick: (emoji: string) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    arrowLeft: 0,
    placement: "bottom" as "top" | "bottom",
  });
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const portalTarget = typeof document === "undefined" ? null : document.body;

  useEffect(() => {
    if (!open) return;

    function updatePosition() {
      const button = buttonRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      const pickerWidth = 292;
      const pickerHeight = pickerRef.current?.offsetHeight || 260;
      const gap = 8;
      const buttonCenter = rect.left + rect.width / 2;
      const maxLeft = window.innerWidth - pickerWidth - gap;
      const left = Math.min(Math.max(gap, buttonCenter - pickerWidth / 2), maxLeft);
      const fitsBelow = rect.bottom + gap + pickerHeight <= window.innerHeight - gap;
      const top = fitsBelow ? rect.bottom + gap : rect.top - pickerHeight - gap;
      const arrowLeft = Math.min(Math.max(14, buttonCenter - left), pickerWidth - 14);

      setPosition({
        top: Math.max(gap, top),
        left,
        arrowLeft,
        placement: fitsBelow ? "bottom" : "top",
      });
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (buttonRef.current?.contains(target) || pickerRef.current?.contains(target)) return;
      setOpen(false);
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="Choose emoji"
        title="Choose emoji"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-base hover:bg-zinc-50"
        onClick={() => setOpen((v) => !v)}
      >
        <FaRegFaceSmile aria-hidden="true" />
      </button>
      {portalTarget && open
        ? createPortal(
            <div
              ref={pickerRef}
              className="fixed z-[70] w-[292px]"
              style={{ top: position.top, left: position.left }}
            >
              <span
                className={[
                  "absolute h-3 w-3 rotate-45 border-zinc-200 bg-white",
                  position.placement === "bottom"
                    ? "-top-1.5 border-l border-t"
                    : "-bottom-1.5 border-b border-r",
                ].join(" ")}
                style={{ left: position.arrowLeft - 6 }}
              />
              <EmojiPicker
                onPick={async (emoji) => {
                  await onPick(emoji);
                  setOpen(false);
                }}
              />
            </div>,
          portalTarget,
        )
        : null}
    </>
  );
}

