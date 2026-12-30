import React from "react";
import type { Metadata } from "next";
import { ProfileDetailView } from "@/components/profiles/ProfileDetailView";
import { buildOgMetadataFields, sanitizeOgSlug, toNextMetadata } from "@/lib/og/ogData";

export function generateStaticParams() {
  return [{ id: "default" }];
}

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  if (process.env.NEXT_PUBLIC_IS_DESKTOP === "true") {
    return { title: "Profile" };
  }
  const { id } = await params;
  const clean = sanitizeOgSlug(id);
  const payload = await buildOgMetadataFields({
    kind: "profile",
    slug: clean,
    originalPath: clean ? `/profiles/${encodeURIComponent(clean)}` : "/profiles",
  });
  return toNextMetadata(payload);
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <ProfileDetailView userId={id} />
    </div>
  );
}
