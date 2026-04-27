"use client";

import { useEffect, useState } from "react";
import { FaXmark } from "react-icons/fa6";

export default function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) {
      // Keep the drawer in the DOM long enough for enter/exit transitions.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMounted(true);
      let secondFrame = 0;
      const firstFrame = requestAnimationFrame(() => {
        secondFrame = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(firstFrame);
        cancelAnimationFrame(secondFrame);
      };
    }

    setVisible(false);
    const timeout = window.setTimeout(() => setMounted(false), 260);
    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    if (open) window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Close"
        className={[
          "absolute inset-0 bg-black/20 transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0",
        ].join(" ")}
        onClick={onClose}
      />
      <aside
        className={[
          "absolute right-0 top-0 h-full w-full max-w-5xl transform-gpu border-l border-zinc-200 bg-white shadow-2xl transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform lg:w-[82vw]",
          visible ? "translate-x-0 opacity-100" : "translate-x-[calc(100%+16px)] opacity-0",
        ].join(" ")}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-zinc-900">{title || "Details"}</div>
          </div>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            onClick={onClose}
            aria-label="Close"
          >
            <FaXmark aria-hidden="true" />
          </button>
        </div>
        <div className="h-[calc(100%-49px)] overflow-auto">{children}</div>
      </aside>
    </div>
  );
}

