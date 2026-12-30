"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HomeLanding } from "./HomeLanding";

const ENV_DISABLE_LANDING =
  (process.env.NEXT_PUBLIC_DISABLE_LANDING || "").trim().toLowerCase() === "true";

export const HomeEntryGate: React.FC = () => {
  const router = useRouter();
  const [checkedRuntime, setCheckedRuntime] = useState(ENV_DISABLE_LANDING);
  const [skipLanding, setSkipLanding] = useState(ENV_DISABLE_LANDING);

  useEffect(() => {
    if (ENV_DISABLE_LANDING) {
      router.replace("/projects");
      return;
    }

    let cancelled = false;
    fetch("/api/public-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.disableLanding === true) {
          setSkipLanding(true);
          router.replace("/projects");
        } else {
          setCheckedRuntime(true);
        }
      })
      .catch(() => {
        if (!cancelled) setCheckedRuntime(true);
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (skipLanding) {
    return (
      <div className="chrono-rework-shell min-h-screen w-full bg-[#090a0d]" />
    );
  }

  if (!checkedRuntime) {
    return <HomeLanding />;
  }

  return <HomeLanding />;
};
