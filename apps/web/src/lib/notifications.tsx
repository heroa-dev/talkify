"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io, Socket } from "socket.io-client";
import { API_URL } from "@/lib/api";

export type NotificationEvent =
  | {
      type: "post_created";
      post: { id: string; title: string; category?: { id: string; name: string; color: string | null } };
      author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
      createdAt: string;
    }
  | {
      type: "comment_created";
      post: { id: string; title: string };
      comment: { id: string };
      author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
      createdAt: string;
    }
  | {
      type: "reaction_created";
      targetType: "POST" | "COMMENT";
      emoji: string;
      post: { id: string; title: string };
      comment?: { id: string };
      author: { id: string; fullName: string; username: string; avatarUrl?: string | null };
      createdAt: string;
    }
  | {
      type: "user_signup_pending";
      user: { id: string; fullName: string; username: string };
      createdAt: string;
    }
  | { type: "account_approved"; createdAt: string };

type NotificationContextValue = {
  items: NotificationEvent[];
  unread: number;
  desktopPermission: NotificationPermission | "unsupported";
  requestDesktopPermission: () => Promise<void>;
  markAllRead: () => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<NotificationEvent[]>([]);
  const [unread, setUnread] = useState(0);
  const [desktopPermission, setDesktopPermission] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  useEffect(() => {
    let socket: Socket | null = null;

    function sendAuth() {
      const token = localStorage.getItem("authToken");
      if (!token) {
        socket?.disconnect();
        return;
      }
      if (!socket?.connected) socket?.connect();
      socket?.emit("auth", { token });
    }

    function connect() {
      socket = io(API_URL, {
        withCredentials: true,
        transports: ["websocket"],
      });

      sendAuth();
      socket.on("connect", sendAuth);

      socket.on("notification", (evt: NotificationEvent) => {
        setItems((prev) => [evt, ...prev].slice(0, 50));
        setUnread((u) => u + 1);
        showDesktopNotification(evt);
      });
    }

    connect();
    window.addEventListener("auth-token-changed", sendAuth);
    return () => {
      window.removeEventListener("auth-token-changed", sendAuth);
      socket?.disconnect();
    };
  }, []);

  const value = useMemo<NotificationContextValue>(
    () => ({
      items,
      unread,
      desktopPermission,
      requestDesktopPermission: async () => {
        if (!("Notification" in window)) {
          setDesktopPermission("unsupported");
          return;
        }
        const permission = await Notification.requestPermission();
        setDesktopPermission(permission);
      },
      markAllRead: () => setUnread(0),
    }),
    [desktopPermission, items, unread],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

function formatDesktop(evt: NotificationEvent) {
  switch (evt.type) {
    case "post_created":
      return { title: "New post", body: `${evt.author.fullName}: ${evt.post.title}` };
    case "comment_created":
      return { title: "New comment", body: `${evt.author.fullName} commented on ${evt.post.title}` };
    case "reaction_created":
      return {
        title: "New reaction",
        body: `${evt.author.fullName} reacted ${evt.emoji} to your ${evt.targetType === "POST" ? "post" : "comment"}`,
      };
    case "user_signup_pending":
      return { title: "Signup pending", body: `${evt.user.fullName} (@${evt.user.username})` };
    case "account_approved":
      return { title: "Account approved", body: "Your account has been approved." };
  }
}

function showDesktopNotification(evt: NotificationEvent) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const { title, body } = formatDesktop(evt);
  new Notification(title, {
    body,
    icon: evt.type === "reaction_created" || evt.type === "post_created" || evt.type === "comment_created"
      ? evt.author.avatarUrl || undefined
      : undefined,
  });
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationsProvider");
  return ctx;
}

