import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
}: {
  title: string;
  description?: ReactNode;
}) {
  return (
    <div>
      <h1 className="font-heading text-2xl font-bold tracking-tight text-on-surface">
        {title}
      </h1>
      {description && (
        <p className="mt-2 font-body text-sm text-on-surface-variant">
          {description}
        </p>
      )}
    </div>
  );
}
