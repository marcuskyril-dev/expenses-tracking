CREATE TABLE IF NOT EXISTS public.ocr_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id UUID NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  used_at DATE NOT NULL DEFAULT CURRENT_DATE,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count > 0),
  UNIQUE (household_id, user_id, used_at)
);

CREATE INDEX IF NOT EXISTS ocr_usage_household_used_at_idx
  ON public.ocr_usage (household_id, used_at);

ALTER TABLE public.ocr_usage ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'ocr_usage'
      AND policyname = 'household members only'
  ) THEN
    CREATE POLICY "household members only"
      ON public.ocr_usage
      FOR ALL
      TO authenticated
      USING (
        household_id IN (
          SELECT household_id
          FROM public.household_members
          WHERE user_id = auth.uid()
        )
      )
      WITH CHECK (
        household_id IN (
          SELECT household_id
          FROM public.household_members
          WHERE user_id = auth.uid()
        )
      );
  END IF;
END
$$;

GRANT SELECT, INSERT, UPDATE ON TABLE public.ocr_usage TO authenticated;
