"use client";

import { useParams } from "next/navigation";
import UserProfileDetails from "@/components/UserProfileDetails";

export default function UserProfilePage() {
  const params = useParams<{ id: string }>();

  return (
    <div className="min-h-dvh bg-zinc-50">
      <main className="mx-auto max-w-4xl px-6 py-10">
        <UserProfileDetails userId={params.id} />
      </main>
    </div>
  );
}
