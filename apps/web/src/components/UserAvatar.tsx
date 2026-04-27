"use client";

export default function UserAvatar({
  fullName,
  avatarUrl,
  size = "sm",
}: {
  fullName: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass = size === "lg" ? "h-20 w-20 text-xl" : size === "md" ? "h-9 w-9 text-sm" : "h-7 w-7 text-xs";
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={fullName}
        className={`${sizeClass} shrink-0 rounded-full border border-zinc-200 object-cover`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 font-semibold text-zinc-600`}
      title={fullName}
    >
      {initials}
    </span>
  );
}
