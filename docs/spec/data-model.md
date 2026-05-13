# Data Model — SnackMoney

All tables live in Supabase (Postgres). Types are generated via
`supabase gen types typescript --local > types/database.ts` — never hand-write them.

---

## Schema

### `households`

```sql
CREATE TABLE households (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  gst_rate      NUMERIC(4,4) NOT NULL DEFAULT 0.09,
  invite_token  TEXT NOT NULL UNIQUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

`invite_token` is generated at insert time by a DB function that produces a
6-character uppercase alphanumeric string excluding O, 0, I, 1.
The token is permanent until the owner calls `regenerate_invite_token(household_id)`.

---

### `household_members`

```sql
CREATE TABLE household_members (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  display_name  TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'member', -- 'owner' | 'member'
  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (household_id, user_id),
  UNIQUE (user_id)  -- one household per user, globally
);
```

The `UNIQUE (user_id)` constraint is the DB-level enforcement of the one-household
rule. No application code can put a user in two households.

---

### `expenses`

```sql
CREATE TABLE expenses (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  paid_by       UUID NOT NULL REFERENCES household_members(id),
  occurred_at   DATE NOT NULL DEFAULT CURRENT_DATE,
  notes         TEXT,
  receipt_url   TEXT,         -- V2: OCR source image in Supabase Storage
  gst_enabled   BOOLEAN NOT NULL DEFAULT true,
  gst_rate      NUMERIC(4,4) NOT NULL DEFAULT 0.09,
  created_by    UUID NOT NULL REFERENCES auth.users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Subtotal and total are NOT stored columns.** They are computed at query time
(`SUM(expense_items.amount)` and `subtotal * (1 + gst_rate)` when enabled).
Storing derived values creates sync bugs when items are edited.

`gst_rate` is copied from `households.gst_rate` at insert time so historical
expenses are unaffected by future rate changes.

---

### `expense_items`

```sql
CREATE TABLE expense_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id      UUID NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,           -- raw user input
  normalized_name TEXT NOT NULL,           -- output of normalize() in lib/utils/normalize.ts
  amount          NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  category_id     UUID REFERENCES categories(id) ON DELETE SET NULL,
  sort_order      SMALLINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

`normalized_name` is computed client-side before insert using the normalize
function. It is used for `item_category_mappings` lookups — never the raw name.

---

### `categories`

```sql
CREATE TABLE categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  UUID REFERENCES households(id) ON DELETE CASCADE,  -- NULL = system category
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL,             -- lowercase, hyphenated, used for dedup
  color         TEXT NOT NULL DEFAULT '#6B7280',
  icon          TEXT NOT NULL DEFAULT '🛒',
  is_system     BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (household_id, slug)
);
```

System categories have `household_id = NULL` and `is_system = true`.
They are visible to all households and cannot be modified or deleted by users.

`slug` is the normalized form of `name` (lowercase, spaces to hyphens).
Used for duplicate detection before creating a new custom category.

---

### `item_category_mappings`

```sql
CREATE TABLE item_category_mappings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id          UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  normalized_item_name  TEXT NOT NULL,
  category_id           UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  usage_count           INTEGER NOT NULL DEFAULT 1,
  last_used_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (household_id, normalized_item_name)
);
```

On every expense item save, this table is upserted:
- If `(household_id, normalized_item_name)` already exists: increment `usage_count`,
  update `category_id` (user correction overwrites) and `last_used_at`
- If it does not exist: insert with `usage_count = 1`

This is the learning mechanism. It self-heals when users correct mis-mappings.

---

### `ocr_usage` (V2, create alongside OCR feature)

```sql
CREATE TABLE ocr_usage (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id  UUID NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES auth.users(id),
  used_at       DATE NOT NULL DEFAULT CURRENT_DATE,
  count         INTEGER NOT NULL DEFAULT 1,
  UNIQUE (household_id, user_id, used_at)
);
```

Checked and incremented inside the `/api/ocr` Route Handler before calling OpenAI.
Daily limit per user: 5. Monthly limit per household: 150.

---

## Relationships

```
households ──< household_members >── auth.users
           ──< expenses >──────────── household_members (paid_by)
           ──< categories
           ──< item_category_mappings >── categories

expenses ──< expense_items >── categories
```

---

## Row Level Security

All tables are protected by RLS. The pattern is consistent across every table:

```sql
-- Example: expenses
CREATE POLICY "household members only" ON expenses
  FOR ALL USING (
    household_id IN (
      SELECT household_id FROM household_members
      WHERE user_id = auth.uid()
    )
  );
```

The same shape applies to `expense_items`, `categories`, `item_category_mappings`,
and `ocr_usage` — always checking that `household_id` is the user's household.

`household_members` uses a self-referencing check:
```sql
CREATE POLICY "members can read own household" ON household_members
  FOR SELECT USING (
    household_id IN (
      SELECT household_id FROM household_members
      WHERE user_id = auth.uid()
    )
  );
```

System categories (`household_id IS NULL`) are readable by everyone:
```sql
CREATE POLICY "system categories are public" ON categories
  FOR SELECT USING (is_system = true OR household_id IN (...));
```

---

## Indexes

```sql
-- Expense list (most common query)
CREATE INDEX ON expenses (household_id, occurred_at DESC);

-- Items by expense (fetched with expense)
CREATE INDEX ON expense_items (expense_id);

-- Category auto-mapping lookups (hot path on every item type)
CREATE INDEX ON item_category_mappings (household_id, normalized_item_name);

-- Category slug lookup (dedup check on creation)
CREATE INDEX ON categories (household_id, slug);

-- Onboarding: join by token
CREATE INDEX ON households (invite_token);
```

---

## Key RPCs

These are Postgres functions called via `supabase.rpc()` from Server Actions.

### `create_expense_with_items`

Atomic: inserts expense, all items, and upserts all mappings in one transaction.

```
Input:
  p_household_id   UUID
  p_paid_by        UUID   -- household_members.id
  p_occurred_at    DATE
  p_gst_enabled    BOOLEAN
  p_gst_rate       NUMERIC
  p_notes          TEXT
  p_items          JSONB  -- [{ name, normalized_name, amount, category_id, sort_order }]

Returns: UUID (expense.id)
```

### `join_household_by_token`

```
Input:
  p_token          TEXT
  p_display_name   TEXT

Logic:
  1. SELECT id FROM households WHERE invite_token = UPPER(p_token)
  2. If not found → RAISE EXCEPTION 'invalid_token'
  3. If user already in household_members → RAISE EXCEPTION 'already_in_household'
  4. INSERT INTO household_members
  5. RETURN household_id

Returns: UUID (household.id)
```

### `regenerate_invite_token`

```
Input:  p_household_id UUID
Guards: caller must be role='owner' in that household
Logic:  UPDATE households SET invite_token = generate_invite_token()
Returns: TEXT (new token)
```

### `get_monthly_summary`

```
Input:  p_household_id UUID, p_year INT, p_month INT
Returns:
  subtotal          NUMERIC
  gst_total         NUMERIC
  total             NUMERIC
  by_category       JSONB  -- [{ category_id, name, color, icon, subtotal }]
  by_payer          JSONB  -- [{ member_id, display_name, subtotal }]
```

---

## Seeded Data

Applied in a Supabase migration. System categories are inserted with
`household_id = NULL, is_system = true`.

```sql
INSERT INTO categories (name, slug, color, icon, is_system) VALUES
  ('Fruits & Vegetables',       'fruits-vegetables',        '#22C55E', '🥦', true),
  ('Meat & Poultry',            'meat-poultry',             '#EF4444', '🥩', true),
  ('Seafood',                   'seafood',                  '#3B82F6', '🐟', true),
  ('Dairy & Eggs',              'dairy-eggs',               '#FCD34D', '🥛', true),
  ('Bakery',                    'bakery',                   '#F97316', '🍞', true),
  ('Rice, Grains & Pasta',      'rice-grains-pasta',        '#A78BFA', '🌾', true),
  ('Frozen Foods',              'frozen-foods',             '#60A5FA', '🧊', true),
  ('Snacks',                    'snacks',                   '#FB923C', '🍿', true),
  ('Instant Food',              'instant-food',             '#F59E0B', '🍜', true),
  ('Prepared Meals',            'prepared-meals',           '#EC4899', '🍱', true),
  ('Beverages (Non-Alcoholic)', 'beverages-non-alcoholic',  '#38BDF8', '🧃', true),
  ('Beverages (Alcoholic)',     'beverages-alcoholic',      '#8B5CF6', '🍷', true),
  ('Cooking Oil',               'cooking-oil',              '#FBBF24', '🫒', true),
  ('Sauces & Condiments',       'sauces-condiments',        '#F87171', '🫙', true),
  ('Spices & Seasonings',       'spices-seasonings',        '#D97706', '🧂', true),
  ('Baking Supplies',           'baking-supplies',          '#C084FC', '🧁', true),
  ('Cleaning Supplies',         'cleaning-supplies',        '#4ADE80', '🧹', true),
  ('Personal Care',             'personal-care',            '#F472B6', '🧴', true),
  ('Household Essentials',      'household-essentials',     '#94A3B8', '🏠', true),
  ('Baby Products',             'baby-products',            '#E879F9', '👶', true),
  ('Pet Supplies',              'pet-supplies',             '#A3E635', '🐾', true),
  ('Health & Supplements',      'health-supplements',       '#34D399', '💊', true),
  ('Other',                     'other',                    '#9CA3AF', '📦', true);
```
