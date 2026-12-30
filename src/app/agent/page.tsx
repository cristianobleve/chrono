"use client";

import { LinearAgentView } from "@/components/agent/LinearAgentView";

export default function AgentPage() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      <LinearAgentView />
    </div>
  );
}
