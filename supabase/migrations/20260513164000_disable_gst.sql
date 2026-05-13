-- Treat receipt line amounts as final totals; stop applying per-expense GST.

ALTER TABLE public.expenses
  ALTER COLUMN gst_enabled SET DEFAULT false;

UPDATE public.expenses
SET gst_enabled = false
WHERE gst_enabled = true;

CREATE OR REPLACE FUNCTION public.create_expense_with_items(
  p_household_id uuid,
  p_paid_by uuid,
  p_occurred_at date,
  p_gst_enabled boolean,
  p_gst_rate numeric,
  p_notes text,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id UUID;
  v_expense_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM household_members hm
    WHERE hm.user_id = v_user_id
      AND hm.household_id = p_household_id
  ) THEN
    RAISE EXCEPTION 'no_household';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'no_items';
  END IF;

  INSERT INTO expenses (household_id, paid_by, occurred_at, gst_enabled, gst_rate, notes, created_by)
  VALUES (p_household_id, p_paid_by, p_occurred_at, false, p_gst_rate, p_notes, v_user_id)
  RETURNING id INTO v_expense_id;

  INSERT INTO expense_items (expense_id, name, normalized_name, amount, category_id, sort_order)
  SELECT
    v_expense_id,
    (item->>'name')::text,
    (item->>'normalized_name')::text,
    (item->>'amount')::numeric,
    NULLIF((item->>'category_id')::text, '')::uuid,
    COALESCE((item->>'sort_order')::smallint, 0)
  FROM jsonb_array_elements(p_items) AS item;

  INSERT INTO item_category_mappings (household_id, normalized_item_name, category_id, usage_count, last_used_at)
  SELECT
    p_household_id,
    (item->>'normalized_name')::text,
    ((item->>'category_id')::text)::uuid,
    1,
    now()
  FROM jsonb_array_elements(p_items) AS item
  WHERE (item ? 'category_id')
    AND (item->>'category_id') IS NOT NULL
    AND (item->>'category_id') <> ''
  ON CONFLICT (household_id, normalized_item_name)
  DO UPDATE SET
    usage_count = item_category_mappings.usage_count + 1,
    category_id = EXCLUDED.category_id,
    last_used_at = now();

  RETURN v_expense_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_expense_with_items(
  p_household_id uuid,
  p_paid_by uuid,
  p_occurred_at date,
  p_gst_enabled boolean,
  p_gst_rate numeric,
  p_name text,
  p_notes text,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_expense_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM household_members hm
    WHERE hm.user_id = v_user_id
      AND hm.household_id = p_household_id
  ) THEN
    RAISE EXCEPTION 'no_household';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'no_items';
  END IF;

  INSERT INTO expenses (household_id, paid_by, occurred_at, gst_enabled, gst_rate, name, notes, created_by)
  VALUES (p_household_id, p_paid_by, p_occurred_at, false, p_gst_rate, p_name, p_notes, v_user_id)
  RETURNING id INTO v_expense_id;

  INSERT INTO expense_items (expense_id, name, normalized_name, amount, category_id, sort_order)
  SELECT
    v_expense_id,
    (item->>'name')::text,
    (item->>'normalized_name')::text,
    (item->>'amount')::numeric,
    NULLIF((item->>'category_id')::text, '')::uuid,
    COALESCE((item->>'sort_order')::smallint, 0)
  FROM jsonb_array_elements(p_items) AS item;

  INSERT INTO item_category_mappings (household_id, normalized_item_name, category_id, usage_count, last_used_at)
  SELECT
    p_household_id,
    (item->>'normalized_name')::text,
    ((item->>'category_id')::text)::uuid,
    1,
    now()
  FROM jsonb_array_elements(p_items) AS item
  WHERE (item ? 'category_id')
    AND (item->>'category_id') IS NOT NULL
    AND (item->>'category_id') <> ''
  ON CONFLICT (household_id, normalized_item_name)
  DO UPDATE SET
    usage_count = item_category_mappings.usage_count + 1,
    category_id = EXCLUDED.category_id,
    last_used_at = now();

  RETURN v_expense_id;
END;
$function$;
