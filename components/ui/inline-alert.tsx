import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

export function InlineAlert({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-lg border border-error-container bg-error-container px-3 py-2 text-sm text-on-error-container",
        className,
      )}
      {...props}
    />
  );
}
