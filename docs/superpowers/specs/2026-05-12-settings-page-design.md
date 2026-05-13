## Goal

Upgrade the Settings page to let a signed-in household member:

- Update their **display name** (the only editable field)
- View their **household id**
- Copy their **household invite token**
- View the **members in their household**

## Non-goals

- Editing any other profile fields
- Editing household properties (name, GST rate, etc.)
- Regenerating invite tokens (future feature)

## Data model assumptions

From `docs/spec/data-model.md`:

- `household_members.display_name` is the authoritative name shown within a household.
- `households.invite_token` is a permanent token until regenerated via RPC.
- Household membership is enforced by middleware and the `household_id` cookie.

## Architecture / data fetching

- `app/(app)/settings/page.tsx` is a **Server Component**:
  - Reads `household_id` from cookies
  - Uses the Supabase server client to load:
    - current auth user (`auth.getUser()`)
    - current member row in `household_members` (by `user_id`)
    - household info in `households` (by `household_id`)
    - all household members in `household_members` (by `household_id`)
- The editable display name control is a small **Client Component** that calls a Server Action.

## Mutations

- New Server Action `lib/actions/members.ts`:
  - `updateDisplayName({ displayName })`
  - Validates non-empty trimmed string
  - Updates the current user's row in `household_members` (scoped by `user_id`)
  - Returns `{ data, error }` (never throws)

## UX / UI design

- Page structure: a `PageHeader`, then a responsive grid of cards:
  - **Profile**
    - “Display name” input (editable)
    - Save button + inline feedback (success/error)
  - **Household**
    - Household ID (read-only, monospaced)
    - Invite token (read-only, monospaced) + Copy button
  - **Members**
    - List of household members showing display name and role

Copy behavior:

- Uses `navigator.clipboard.writeText(token)` with a safe fallback if unavailable.

## Header initials / label

`components/app/app-header.tsx` derives the avatar text:

- Prefer `household_members.display_name` when available:
  - Initials: first letters of the first 2 name parts (e.g. “Martin Lee” → “ML”)
- Otherwise fall back to email:
  - Initials: first letter of the email local-part (e.g. “martinlee@…” → “M”)

The accessible label uses display name if present, else email.

