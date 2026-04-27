"use client";

import { useMemo, useState } from "react";

const EMOJIS = [
  "👍",
  "👎",
  "❤️",
  "🔥",
  "🎉",
  "✅",
  "👀",
  "😂",
  "😮",
  "😢",
  "😡",
  "🙏",
  "💡",
  "🚀",
  "📌",
  "❓",
  "📝",
  "📣",
  "⚠️",
  "🤝",
  "🙌",
  "🤔",
  "👏",
  "💯",
  "✨",
  "🔒",
  "🔓",
  "📎",
  "🧩",
  "🗂️",
  "📚",
  "🧪",
];

export default function EmojiPicker({
  onPick,
  initialQuery = "",
}: {
  onPick: (emoji: string) => void;
  initialQuery?: string;
}) {
  const [q, setQ] = useState(initialQuery);

  const items = useMemo(() => {
    const query = q.trim();
    if (!query) return EMOJIS;
    // Minimal "search": match by emoji char presence (useful when user pastes an emoji)
    return EMOJIS.filter((e) => e.includes(query));
  }, [q]);

  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-2 shadow-sm">
      <input
        className="w-full rounded-md border border-zinc-200 px-2 py-1.5 text-sm outline-none focus:border-zinc-400"
        placeholder="Search (optional)…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="mt-2 grid grid-cols-7 gap-1">
        {items.map((e) => (
          <button
            key={e}
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-transparent text-lg hover:border-zinc-200 hover:bg-zinc-50"
            onClick={() => onPick(e)}
            title={e}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}

