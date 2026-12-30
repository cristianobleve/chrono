import React from "react";
import type { Metadata } from "next";
import { ProjectDetailView } from "@/components/projects/ProjectDetailView";
import { buildOgMetadataFields, sanitizeOgSlug, toNextMetadata } from "@/lib/og/ogData";

export function generateStaticParams() {
  return [{ id: "default" }];
}

interface ProjectPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  if (process.env.NEXT_PUBLIC_IS_DESKTOP === "true") {
    return { title: "Project" };
  }
  const { id } = await params;
  const clean = sanitizeOgSlug(id);
  const payload = await buildOgMetadataFields({
    kind: "project",
    slug: clean,
    originalPath: clean ? `/project/${encodeURIComponent(clean)}` : "/projects",
  });
  return toNextMetadata(payload);
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { id } = await params;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <ProjectDetailView slug={id} />
    </div>
  );
}
