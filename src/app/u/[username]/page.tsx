import React from "react";
import type { Metadata } from "next";
import { ProfileDetailView } from "@/components/profiles/ProfileDetailView";
import { buildOgMetadataFields, sanitizeOgSlug, toNextMetadata } from "@/lib/og/ogData";

export function generateStaticParams() {
  return [{ username: "default" }];
}

interface ProfileUserPageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: ProfileUserPageProps): Promise<Metadata> {
  if (process.env.NEXT_PUBLIC_IS_DESKTOP === "true") {
    return { title: "Profile" };
  }
  const { username } = await params;
  const clean = sanitizeOgSlug(username);
  const payload = await buildOgMetadataFields({
    kind: "profile",
    slug: clean,
    originalPath: clean ? `/u/${encodeURIComponent(clean)}` : "/u",
  });
  return toNextMetadata(payload);
}

export default async function ProfileUserPage({ params }: ProfileUserPageProps) {
  const { username } = await params;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <ProfileDetailView userId={username} />
    </div>
  );
}
