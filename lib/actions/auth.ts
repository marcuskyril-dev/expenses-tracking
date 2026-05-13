"use server";

import { cookies } from "next/headers";

import { createServerSupabaseClient } from "@/lib/supabase/server";

type ActionResult<T> = { data: T | null; error: string | null };

export async function loginWithEmailPassword(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ userId: string }>> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email) return { data: null, error: "missing_email" };
  if (!password) return { data: null, error: "missing_password" };

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: { userId: data.user.id }, error: null };
}

export async function signupWithEmailPassword(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ needsEmailConfirmation: boolean }>> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email) return { data: null, error: "missing_email" };
  if (!password) return { data: null, error: "missing_password" };
  if (password.length < 6) return { data: null, error: "password_too_short" };

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    return { data: null, error: error.message };
  }

  const needsEmailConfirmation =
    !!data.user && !data.user.confirmed_at && !data.session;

  return { data: { needsEmailConfirmation }, error: null };
}

export async function logout(): Promise<ActionResult<null>> {
  const supabase = await createServerSupabaseClient();

  const { error } = await supabase.auth.signOut();

  if (error) {
    return { data: null, error: error.message };
  }

  const cookieStore = await cookies();
  cookieStore.delete("household_id");

  return { data: null, error: null };
}
