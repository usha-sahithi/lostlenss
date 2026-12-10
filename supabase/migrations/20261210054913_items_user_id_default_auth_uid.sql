/*
# Default items.user_id to the authenticated user

1. Purpose
- Fixes report submissions failing with a not-null violation on items.user_id.
- The report form intentionally omits user_id (the owner must come from the signed-in session,
  never from the client), so the database now fills it via auth.uid().

2. Changes
- `items.user_id`: add DEFAULT auth.uid() (no data change; existing rows untouched).

3. Security
- No policy changes. The INSERT policy already requires auth.uid() = user_id, which the default
  now satisfies.
*/

ALTER TABLE items ALTER COLUMN user_id SET DEFAULT auth.uid();
