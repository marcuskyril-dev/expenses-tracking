-- Allow members to update their own display name only.

ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'household_members'
      AND policyname = 'members_update_own_display_name'
  ) THEN
    CREATE POLICY "members_update_own_display_name"
      ON public.household_members
      FOR UPDATE
      TO authenticated
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END
$$;

-- Restrict UPDATE privilege to display_name column only.
REVOKE UPDATE ON TABLE public.household_members FROM anon, authenticated;
GRANT SELECT ON TABLE public.household_members TO authenticated;
GRANT UPDATE (display_name) ON TABLE public.household_members TO authenticated;

