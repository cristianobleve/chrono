import { Metadata } from "next";
import { TimelineView } from "@/components/timeline/TimelineView";

export const metadata: Metadata = {
  title: "Roadmap & Historical Timeline | Chrono",
  description: "Chronological view and audit log of every change, creation, and progress update across projects and issues.",
};

export default function TimelinePage() {
  return <TimelineView />;
}
