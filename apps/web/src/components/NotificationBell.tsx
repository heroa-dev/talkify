"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useNotifications, type NotificationEvent } from "@/lib/notifications";
import { FaBell } from "react-icons/fa6";

function format(evt: NotificationEvent) {
  switch (evt.type) {
    case "post_created":
      return {
        title: "New post",
        body: `${evt.author.fullName}: ${evt.post.title}`,
        href: `/posts/${evt.post.id}`,
      };
    case "comment_created":
      return {
        title: "New comment",
        body: `${evt.author.fullName} commented on: ${evt.post.title}`,
        href: `/posts/${evt.post.id}`,
      };
    case "reaction_created":
      return {
        title: "New reaction",
        body: `${evt.author.fullName} reacted ${evt.emoji} to your ${evt.targetType === "POST" ? "post" : "comment"}`,
        href: `/posts/${evt.post.id}`,
      };
    case "user_signup_pending":
      return {
        title: "Signup pending",
        body: `${evt.user.fullName} (@${evt.user.username})`,
        href: "/admin",
      };
    case "account_approved":
      return {
        title: "Approved",
        body: "Your account has been approved.",
        href: "/login",
      };
  }
}

export default function NotificationBell() {
  const { items, unread, desktopPermission, requestDesktopPermission, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);

  const latest = useMemo(() => items.slice(0, 10), [items]);

  return (
    <div className="relative">
      <button
        type="button"
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900"
        aria-label="Notifications"
        title="Notifications"
        onClick={() => {
          setOpen((v) => !v);
          markAllRead();
        }}
      >
        <FaBell aria-hidden="true" className="text-sm" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-semibold leading-4 text-white">
            {unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-96 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2">
            <span className="text-xs font-semibold text-zinc-700">Latest</span>
            {desktopPermission === "default" ? (
              <button
                type="button"
                className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50"
                onClick={() => void requestDesktopPermission()}
              >
                Enable desktop
              </button>
            ) : null}
          </div>
          <ul className="max-h-[420px] overflow-auto">
            {latest.map((evt, idx) => {
              const f = format(evt);
              return (
                <li key={idx} className="border-b border-zinc-100 last:border-b-0">
                  <Link
                    className="block px-3 py-2 hover:bg-zinc-50"
                    href={f.href}
                    onClick={() => setOpen(false)}
                  >
                    <div className="text-xs font-medium text-zinc-900">{f.title}</div>
                    <div className="mt-0.5 text-xs text-zinc-600">{f.body}</div>
                    <div className="mt-1 text-[10px] text-zinc-400">{new Date(evt.createdAt).toLocaleString()}</div>
                  </Link>
                </li>
              );
            })}
            {latest.length === 0 ? (
              <li className="px-3 py-10 text-center text-sm text-zinc-500">No notifications yet.</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

