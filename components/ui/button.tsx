"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type Variant = "default" | "secondary" | "outline" | "ghost";
type Size = "default" | "sm";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      type = "button",
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-label text-sm font-bold transition-colors disabled:pointer-events-none disabled:opacity-50",
          size === "default" ? "h-10 px-4 py-2" : "h-9 px-3",
          variant === "default" &&
            "bg-primary text-on-primary hover:bg-primary/90",
          variant === "secondary" &&
            "bg-secondary-container text-on-secondary-container hover:bg-secondary-container/80",
          variant === "outline" &&
            "border border-outline bg-surface-container-lowest text-on-surface hover:bg-surface-container-low",
          variant === "ghost" && "text-on-surface hover:bg-surface-container",
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
