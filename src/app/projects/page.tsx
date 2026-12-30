import React from "react";
import type { Metadata } from "next";
import { ProjectsListView } from "@/components/projects/ProjectsListView";
import { buildOgMetadataFields, toNextMetadata } from "@/lib/og/ogData";

export async function generateMetadata(): Promise<Metadata> {
  if (process.env.NEXT_PUBLIC_IS_DESKTOP === "true") {
    return { title: "Projects" };
  }
  const payload = await buildOgMetadataFields({
    kind: "projects",
    slug: "projects",
    originalPath: "/projects",
  });
  return toNextMetadata(payload);
}

export default function ProjectsPage() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <ProjectsListView />
    </div>
  );
}
