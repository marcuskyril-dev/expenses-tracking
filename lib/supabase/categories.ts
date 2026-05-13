import { cache } from "react";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export type Category = {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  is_system: boolean;
  household_id: string | null;
};

export const getCategories = cache(async (): Promise<Category[]> => {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, slug, color, icon, is_system, household_id")
      .order("is_system", { ascending: false })
      .order("name");

    if (error) return [];
    return (data as Category[]) ?? [];
  } catch {
    return [];
  }
});
