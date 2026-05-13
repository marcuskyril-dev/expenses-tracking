"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

type ActionResult<T> = { data: T | null; error: string | null };

function toSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function createCategory(input: {
  name: string;
  color?: string;
  icon?: string;
}): Promise<ActionResult<{ categoryId: string }>> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return { data: null, error: "not_authenticated" };

  const { data: member, error: memberError } = await supabase
    .from("household_members")
    .select("household_id")
    .eq("user_id", user.id)
    .single();

  if (memberError || !member) return { data: null, error: "no_household" };

  const name = input.name.trim();
  if (!name) return { data: null, error: "missing_name" };

  const slug = toSlug(name);
  if (!slug) return { data: null, error: "invalid_name" };

  const { data: existing } = await supabase
    .from("categories")
    .select("id, name")
    .or(`household_id.eq.${member.household_id},household_id.is.null`)
    .eq("slug", slug)
    .limit(1)
    .maybeSingle();

  if (existing) {
    return { data: null, error: `duplicate_category:${existing.name}` };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      household_id: member.household_id,
      name,
      slug,
      color: input.color ?? "#6B7280",
      icon: input.icon ?? "🛒",
      is_system: false,
    })
    .select("id")
    .single();

  if (error) return { data: null, error: error.message };
  return { data: { categoryId: data.id }, error: null };
}
