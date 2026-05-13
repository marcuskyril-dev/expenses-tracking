"use client";

import type { LabelHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement>;

export function Label({ className, ...props }: LabelProps) {
  return (
    <label
      className={cn(
        "font-label text-xs font-bold leading-none text-on-surface",
        className,
      )}
      {...props}
    />
  );
}
