import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-dvh bg-zinc-50">
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Discussion (LAN)</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Username/password sign-in, admin approval, posts, comments, reactions, notifications.
        </p>
        <div className="mt-6 flex gap-3">
          <Link className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white" href="/login">
            Sign in
          </Link>
          <Link className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium" href="/signup">
            Sign up
          </Link>
          <Link className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-medium" href="/posts">
            View posts
          </Link>
        </div>
      </main>
    </div>
  );
}
