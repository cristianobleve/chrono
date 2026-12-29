"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/i18n";

export default function SettingsRootPage() {
  const router = useRouter();
  const { tr } = useTranslation();

  useEffect(() => {
    router.replace("/settings/general");
  }, [router]);

  return (
    <div className="flex-1 flex items-center justify-center p-12 text-ink-subtle text-xs">
      {tr("Redirecting to settings...", "Reindirizzamento alle impostazioni...")}
    </div>
  );
}
