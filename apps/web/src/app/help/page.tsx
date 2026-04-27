import Link from "next/link";

const sections = [
  {
    title: "Getting Started",
    items: [
      "Sign up with your name, username, and password.",
      "Wait for an admin to approve your account before signing in.",
      "After approval, use Posts to read discussions and create new topics.",
    ],
  },
  {
    title: "Posts",
    items: [
      "Use Create to open the side panel and write a new post.",
      "Pick a type, add a title, and write rich content with formatting or images.",
      "Click any row in the post list to open the post drawer for reading or editing.",
    ],
  },
  {
    title: "Comments And Reactions",
    items: [
      "Write comments at the bottom of a post.",
      "Use the three-dot menu on a comment to reply, edit your comment, or delete it.",
      "Use the smile button to add emoji reactions to posts or comments.",
    ],
  },
  {
    title: "Notifications",
    items: [
      "The bell shows new posts, comments, reactions, approvals, and admin signup alerts.",
      "Enable desktop notifications from the notification menu if your browser asks for permission.",
    ],
  },
  {
    title: "Profile",
    items: [
      "Open Profile from the top navigation to update your avatar, display name, username, or password.",
      "Avatar images can be uploaded up to 1 MB.",
      "Your profile also shows recent activity and contribution statistics.",
    ],
  },
  {
    title: "Admin",
    items: [
      "Admins can approve, block, unblock, or delete users from the Admin page.",
      "Admins can export discussion data from the Admin export page.",
    ],
  },
];

export default function HelpPage() {
  return (
    <main className="min-h-dvh bg-zinc-50">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Guide</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">Help and About</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            This discussion platform is built for a local team or classroom to share posts, ask questions,
            leave threaded comments, react with emojis, and keep everyone updated with realtime notifications.
          </p>
          <div className="mt-4">
            <Link className="text-sm font-medium text-zinc-900 underline underline-offset-4" href="/posts">
              Go to posts
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {sections.map((section) => (
            <section key={section.title} className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-zinc-900">{section.title}</h2>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-600">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
