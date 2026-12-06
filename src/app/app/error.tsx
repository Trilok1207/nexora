"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui";
import { Icon } from "@/components/icons";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[nexora] route error", error);
  }, [error]);

  return (
    <div className="panel flex flex-col items-center px-6 py-14 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/25">
        <Icon name="shield" size={20} />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-white">Something went wrong</h2>
      <p className="mt-1.5 max-w-sm text-sm text-mist-400">
        This page could not be rendered. The error was logged server-side without any private content.
      </p>
      <Button onClick={reset} className="mt-5">
        Try again
      </Button>
    </div>
  );
}
