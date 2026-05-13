import type { Category } from "@/lib/supabase/categories";

type Props = {
  category: Pick<Category, "name" | "color" | "icon">;
  size?: "sm" | "md";
};

export function CategoryBadge({ category, size = "sm" }: Props) {
  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-xs gap-1"
      : "px-2.5 py-1 text-sm gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${sizeClasses}`}
      style={{
        backgroundColor: `${category.color}18`,
        color: category.color,
      }}
    >
      <span aria-hidden>{category.icon}</span>
      {category.name}
    </span>
  );
}
