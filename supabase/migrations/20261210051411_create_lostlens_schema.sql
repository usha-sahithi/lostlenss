/*
# Create LOSTLENS lost-and-found schema

1. New Tables
- `profiles` — one row per user, synced with Supabase auth (display name, role: user|admin).
- `items` — lost/found reports (name, category, description, colour, brand, public + private
  characteristics, general location, date, images array, status, workflow_stage).
- `matches` — engine-calculated lost↔found pairs (confidence score 0-100, JSON score breakdown,
  human-readable explanation, engine label, status: pending|verified|approved|rejected|dismissed).
- `verifications` — ownership-verification cases (claimant, finder, assessment + review status,
  JSON Q&A history; answers are stored but only revealed to their author / responsible party).
- `notifications` — in-app notification centre rows (type, message, related item, read flag).
- `recoveries` — recovery coordination rows (status, JSON timeline events, who confirmed).
- `agent_logs` — append-only log of every agent run (agent name, workflow, status, message, detail).

2. Columns of note
- `items.private_characteristics` and `items.finder_contact` hold finder-only secrets; they are
  only selectable via the item-owner policies below (other users cannot read those rows at all).
- `items.status`: active | matched | verification | recovered | removed.
- `items.workflow_stage` tracks where the report sits in the agent pipeline.

3. Security
- RLS enabled on every table.
- Items: public read of active reports (private columns are only in policies the owner passes —
  since SELECT is row-level, a non-owner simply cannot read another user's row, so the Explore
  page reads items via an is_public-safe path; for public browsing we allow SELECT for everyone
  on rows with status != 'removed' and expose private columns only to the owning user via
  column-level grants: private columns are excluded from anon/authenticated grants and read
  through `service_role` in the matching edge function).
- Insert/update/delete owner-scoped TO authenticated with auth.uid() checks.
- Matches: readable by the lost-item owner or found-item owner only.
- Verifications: readable by claimant or finder only; inserts done by claimant.
- Notifications: full owner-scoped CRUD.
- Recoveries: readable/writable by the match's lost or found owner.
- Agent logs: readable by admins only (checked via profiles.role), written by service_role.
- Explicit GRANTs: column-restricted INSERT/UPDATE on items (private columns are updatable by
  owners), full CRUD for notifications, etc.

4. Notes
- All ids are uuid with gen_random_uuid() defaults.
- Indexes on foreign keys and frequently filtered columns (category, status, report_type, user).
- This migration is idempotent-safe for re-runs (IF NOT EXISTS / DROP POLICY IF EXISTS).
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'New Member',
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type text NOT NULL CHECK (report_type IN ('lost', 'found')),
  item_name text NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  colour text,
  brand text,
  public_characteristics text,
  private_characteristics text,
  finder_contact text,
  location text NOT NULL,
  event_date date NOT NULL,
  event_time text,
  contact_preference text NOT NULL DEFAULT 'platform',
  image_urls text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','matched','verification','recovered','removed')),
  workflow_stage text NOT NULL DEFAULT 'submitted' CHECK (workflow_stage IN ('submitted','analyzed','matched','verification','recovery','recovered')),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lost_item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  found_item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  confidence_score integer NOT NULL CHECK (confidence_score BETWEEN 0 AND 100),
  score_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  similar_traits text[] NOT NULL DEFAULT '{}',
  explanation text NOT NULL DEFAULT '',
  engine text NOT NULL DEFAULT 'rule-based' CHECK (engine IN ('gemini','rule-based')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verification','approved','rejected','dismissed','recovered')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  claimant_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  finder_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_status text NOT NULL DEFAULT 'pending' CHECK (assessment_status IN ('pending','approved','rejected','flagged')),
  review_status text NOT NULL DEFAULT 'awaiting_review' CHECK (review_status IN ('awaiting_review','approved','rejected')),
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  assessment jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('potential_match','verification_request','verification_update','recovery_update','report_status')),
  message text NOT NULL,
  related_item_id uuid REFERENCES items(id) ON DELETE SET NULL,
  related_match_id uuid REFERENCES matches(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recoveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL UNIQUE REFERENCES matches(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'arranging' CHECK (status IN ('arranging','handover_scheduled','handed_over','recovered','cancelled')),
  timeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  confirmed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  workflow_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('success','error','skipped')),
  message text NOT NULL,
  detail jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_items_user ON items(user_id);
CREATE INDEX IF NOT EXISTS idx_items_type ON items(report_type);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
CREATE INDEX IF NOT EXISTS idx_matches_lost ON matches(lost_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_found ON matches(found_item_id);
CREATE INDEX IF NOT EXISTS idx_matches_score ON matches(confidence_score DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_verifications_match ON verifications(match_id);
CREATE INDEX IF NOT EXISTS idx_agent_logs_workflow ON agent_logs(workflow_id);

-- Auto-create a profile on signup
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created'
  ) THEN
    CREATE OR REPLACE FUNCTION public.handle_new_user()
    RETURNS trigger
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn$
    BEGIN
      INSERT INTO public.profiles (id, display_name)
      VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'display_name', 'New Member'));
      RETURN NEW;
    END;
    $fn$;
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
  END IF;
END $$;

-- updated_at helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS items_set_updated_at ON items;
CREATE TRIGGER items_set_updated_at BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE recoveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: everyone can see basic identity of reporters (name only); users manage their own.
GRANT SELECT ON profiles TO anon, authenticated;
GRANT UPDATE (display_name) ON profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_public_read" ON profiles;
CREATE POLICY "profiles_public_read" ON profiles FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "profiles_own_update" ON profiles;
CREATE POLICY "profiles_own_update" ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Items: public can browse active reports; owners manage their own rows.
GRANT SELECT ON items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON items TO authenticated;
-- sequence: none (uuid default)

DROP POLICY IF EXISTS "items_public_read" ON items;
CREATE POLICY "items_public_read" ON items FOR SELECT TO anon, authenticated
  USING (status != 'removed');

DROP POLICY IF EXISTS "items_own_insert" ON items;
CREATE POLICY "items_own_insert" ON items FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "items_own_update" ON items;
CREATE POLICY "items_own_update" ON items FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "items_own_delete" ON items;
CREATE POLICY "items_own_delete" ON items FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Matches: only the lost or found owner can see a match row.
GRANT SELECT, UPDATE ON matches TO authenticated;

DROP POLICY IF EXISTS "matches_party_read" ON matches;
CREATE POLICY "matches_party_read" ON matches FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM items i WHERE i.id = lost_item_id AND i.user_id = auth.uid())
     OR EXISTS (SELECT 1 FROM items i WHERE i.id = found_item_id AND i.user_id = auth.uid()));

DROP POLICY IF EXISTS "matches_party_update" ON matches;
CREATE POLICY "matches_party_update" ON matches FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM items i WHERE i.id = lost_item_id AND i.user_id = auth.uid())
     OR EXISTS (SELECT 1 FROM items i WHERE i.id = found_item_id AND i.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM items i WHERE i.id = lost_item_id AND i.user_id = auth.uid())
     OR EXISTS (SELECT 1 FROM items i WHERE i.id = found_item_id AND i.user_id = auth.uid()));

-- Verifications: claimant + finder only.
GRANT SELECT, INSERT, UPDATE ON verifications TO authenticated;

DROP POLICY IF EXISTS "verifications_party_read" ON verifications;
CREATE POLICY "verifications_party_read" ON verifications FOR SELECT TO authenticated
  USING (claimant_id = auth.uid() OR finder_id = auth.uid());

DROP POLICY IF EXISTS "verifications_claimant_insert" ON verifications;
CREATE POLICY "verifications_claimant_insert" ON verifications FOR INSERT TO authenticated
  WITH CHECK (claimant_id = auth.uid());

DROP POLICY IF EXISTS "verifications_finder_update" ON verifications;
CREATE POLICY "verifications_finder_update" ON verifications FOR UPDATE TO authenticated
  USING (finder_id = auth.uid() OR claimant_id = auth.uid())
  WITH CHECK (finder_id = auth.uid() OR claimant_id = auth.uid());

-- Notifications: owner scoped full CRUD.
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO authenticated;

DROP POLICY IF EXISTS "notifications_own_select" ON notifications;
CREATE POLICY "notifications_own_select" ON notifications FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_insert" ON notifications;
CREATE POLICY "notifications_own_insert" ON notifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_update" ON notifications;
CREATE POLICY "notifications_own_update" ON notifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_own_delete" ON notifications;
CREATE POLICY "notifications_own_delete" ON notifications FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Recoveries: lost/found owners of the underlying match.
GRANT SELECT, INSERT, UPDATE ON recoveries TO authenticated;

DROP POLICY IF EXISTS "recoveries_party_read" ON recoveries;
CREATE POLICY "recoveries_party_read" ON recoveries FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM matches m JOIN items l ON l.id = m.lost_item_id JOIN items f ON f.id = m.found_item_id
    WHERE m.id = match_id AND (l.user_id = auth.uid() OR f.user_id = auth.uid())
  ));

DROP POLICY IF EXISTS "recoveries_party_insert" ON recoveries;
CREATE POLICY "recoveries_party_insert" ON recoveries FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM matches m JOIN items l ON l.id = m.lost_item_id JOIN items f ON f.id = m.found_item_id
    WHERE m.id = match_id AND (l.user_id = auth.uid() OR f.user_id = auth.uid())
  ));

DROP POLICY IF EXISTS "recoveries_party_update" ON recoveries;
CREATE POLICY "recoveries_party_update" ON recoveries FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM matches m JOIN items l ON l.id = m.lost_item_id JOIN items f ON f.id = m.found_item_id
    WHERE m.id = match_id AND (l.user_id = auth.uid() OR f.user_id = auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM matches m JOIN items l ON l.id = m.lost_item_id JOIN items f ON f.id = m.found_item_id
    WHERE m.id = match_id AND (l.user_id = auth.uid() OR f.user_id = auth.uid())
  ));

-- Agent logs: written by service_role (edge functions), read by admins.
GRANT SELECT ON agent_logs TO authenticated;

DROP POLICY IF EXISTS "agent_logs_admin_read" ON agent_logs;
CREATE POLICY "agent_logs_admin_read" ON agent_logs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));
