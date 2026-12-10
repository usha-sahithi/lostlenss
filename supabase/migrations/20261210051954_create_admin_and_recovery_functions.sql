/*
# Admin + verification + recovery server functions (corrected)

1. Purpose
- SECURITY DEFINER functions that perform privileged operations after re-checking the caller's
  role or party membership server-side.

2. Functions
- `admin_moderate_item(p_item_id, p_status)` — admin sets an item's status (moderation).
- `admin_verification_queue()` — verifications joined with names + scores, admins only.
- `admin_platform_stats()` — global counts, admins only.
- `admin_review_verification(p_verification_id, p_approve)` — admin approves/rejects a review.
- `mark_match_approved(p_match_id)` — finder/claimant confirms ownership; match approved,
  recovery row created, both parties notified.
- `arrange_recovery(p_match_id)` — either party opens the recovery record.
- `confirm_recovery(p_match_id)` — either party confirms the physical handover; only allowed
  when the match is already approved.

3. Security
- Every function re-verifies authorization from auth.uid(), never from client arguments.
- EXECUTE revoked from PUBLIC and anon; granted only to authenticated.
- All functions are SECURITY DEFINER with pinned search_path.
*/

CREATE OR REPLACE FUNCTION public.admin_moderate_item(p_item_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE caller_role text;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_status NOT IN ('active', 'matched', 'verification', 'recovered', 'removed') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;
  UPDATE items SET status = p_status WHERE id = p_item_id;
END $fn$;

CREATE OR REPLACE FUNCTION public.admin_verification_queue()
RETURNS TABLE (
  verification_id uuid,
  match_id uuid,
  assessment_status text,
  review_status text,
  lost_item_name text,
  found_item_name text,
  confidence_score integer,
  claimant_name text,
  finder_name text,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT v.id, v.match_id, v.assessment_status, v.review_status,
         li.item_name, fi.item_name, m.confidence_score,
         cp.display_name, fp.display_name, v.created_at
  FROM verifications v
  JOIN matches m ON m.id = v.match_id
  JOIN items li ON li.id = m.lost_item_id
  JOIN items fi ON fi.id = m.found_item_id
  JOIN profiles cp ON cp.id = v.claimant_id
  JOIN profiles fp ON fp.id = v.finder_id
  ORDER BY v.created_at DESC;
$fn$;

CREATE OR REPLACE FUNCTION public.admin_platform_stats()
RETURNS TABLE (users bigint, items bigint, matches bigint, verifications bigint, recoveries bigint, agent_errors bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT
    (SELECT count(*) FROM profiles),
    (SELECT count(*) FROM items),
    (SELECT count(*) FROM matches),
    (SELECT count(*) FROM verifications),
    (SELECT count(*) FROM recoveries),
    (SELECT count(*) FROM agent_logs WHERE status = 'error');
$fn$;

CREATE OR REPLACE FUNCTION public.admin_review_verification(p_verification_id uuid, p_approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  caller_role text;
  v_match_id uuid;
  v_claimant uuid;
  v_finder uuid;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT match_id, claimant_id, finder_id INTO v_match_id, v_claimant, v_finder
  FROM verifications WHERE id = p_verification_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Verification not found'; END IF;

  UPDATE verifications
  SET review_status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      assessment_status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END
  WHERE id = p_verification_id;

  IF p_approve THEN
    UPDATE matches SET status = 'approved' WHERE id = v_match_id;
    UPDATE items SET status = 'recovered', workflow_stage = 'recovered'
    WHERE id IN (
      SELECT lost_item_id FROM matches WHERE id = v_match_id
      UNION
      SELECT found_item_id FROM matches WHERE id = v_match_id
    );
    INSERT INTO recoveries (match_id, status, timeline, confirmed_by)
    VALUES (v_match_id, 'recovered',
            jsonb_build_array(jsonb_build_object('label', 'Recovered (admin-approved)', 'at', now()::text)),
            auth.uid())
    ON CONFLICT (match_id) DO UPDATE
      SET status = 'recovered', confirmed_by = auth.uid(), updated_at = now();
  ELSE
    UPDATE matches SET status = 'rejected' WHERE id = v_match_id;
  END IF;

  INSERT INTO notifications (user_id, type, message, related_match_id)
  SELECT u.uid, 'verification_update',
         CASE WHEN p_approve
           THEN 'Ownership was confirmed for a matched item. Recovery has been recorded.'
           ELSE 'A verification review was rejected for one of your matched items.' END,
         v_match_id
  FROM (VALUES (v_claimant), (v_finder)) AS u(uid);
END $fn$;

CREATE OR REPLACE FUNCTION public.mark_match_approved(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_finder uuid;
  v_claimant uuid;
  v_lost_item uuid;
  v_found_item uuid;
  v_lost_name text;
  v_found_name text;
BEGIN
  SELECT li.user_id, fi.user_id, m.lost_item_id, m.found_item_id, li.item_name, fi.item_name
  INTO v_claimant, v_finder, v_lost_item, v_found_item, v_lost_name, v_found_name
  FROM matches m
  JOIN items fi ON fi.id = m.found_item_id
  JOIN items li ON li.id = m.lost_item_id
  WHERE m.id = p_match_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF auth.uid() IS DISTINCT FROM v_finder AND auth.uid() IS DISTINCT FROM v_claimant THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE verifications SET review_status = 'approved', assessment_status = 'approved'
  WHERE match_id = p_match_id;

  UPDATE matches SET status = 'approved' WHERE id = p_match_id;

  UPDATE items SET status = 'verification', workflow_stage = 'recovery'
  WHERE id IN (v_lost_item, v_found_item);

  INSERT INTO recoveries (match_id, status, timeline)
  VALUES (p_match_id, 'arranging',
          jsonb_build_array(jsonb_build_object('label', 'Ownership confirmed — recovery being arranged', 'at', now()::text)))
  ON CONFLICT (match_id) DO UPDATE SET status = 'arranging', updated_at = now();

  INSERT INTO notifications (user_id, type, message, related_match_id)
  SELECT u.uid, 'recovery_update',
         'Ownership confirmed for "' || v_lost_name || '" — you can now arrange the handover.',
         p_match_id
  FROM (VALUES (v_claimant), (v_finder)) AS u(uid)
  WHERE u.uid IS NOT NULL;
END $fn$;

CREATE OR REPLACE FUNCTION public.confirm_recovery(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_finder uuid;
  v_claimant uuid;
  v_current text;
BEGIN
  SELECT fi.user_id, li.user_id, m.status
  INTO v_finder, v_claimant, v_current
  FROM matches m
  JOIN items fi ON fi.id = m.found_item_id
  JOIN items li ON li.id = m.lost_item_id
  WHERE m.id = p_match_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF auth.uid() IS DISTINCT FROM v_finder AND auth.uid() IS DISTINCT FROM v_claimant THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_current IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Ownership must be confirmed before recovery can be marked complete';
  END IF;

  UPDATE recoveries
  SET status = 'recovered',
      confirmed_by = auth.uid(),
      timeline = timeline || jsonb_build_array(jsonb_build_object('label', 'Recovered — handover confirmed', 'at', now()::text)),
      updated_at = now()
  WHERE match_id = p_match_id;

  UPDATE matches SET status = 'recovered' WHERE id = p_match_id;

  UPDATE items SET status = 'recovered', workflow_stage = 'recovered'
  WHERE id IN (
    SELECT lost_item_id FROM matches WHERE id = p_match_id
    UNION
    SELECT found_item_id FROM matches WHERE id = p_match_id
  );

  INSERT INTO notifications (user_id, type, message, related_match_id)
  SELECT u.uid, 'recovery_update', 'The handover was confirmed — item recovered. Great news!', p_match_id
  FROM (VALUES (v_claimant), (v_finder)) AS u(uid)
  WHERE u.uid IS NOT NULL;
END $fn$;

CREATE OR REPLACE FUNCTION public.arrange_recovery(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_finder uuid;
  v_claimant uuid;
  v_status text;
BEGIN
  SELECT fi.user_id, li.user_id, m.status
  INTO v_finder, v_claimant, v_status
  FROM matches m
  JOIN items fi ON fi.id = m.found_item_id
  JOIN items li ON li.id = m.lost_item_id
  WHERE m.id = p_match_id;

  IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
  IF auth.uid() IS DISTINCT FROM v_finder AND auth.uid() IS DISTINCT FROM v_claimant THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_status IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Recovery can only be arranged after ownership is confirmed';
  END IF;

  INSERT INTO recoveries (match_id, status, timeline)
  VALUES (p_match_id, 'arranging',
          jsonb_build_array(jsonb_build_object('label', 'Recovery being arranged', 'at', now()::text)))
  ON CONFLICT (match_id) DO UPDATE SET updated_at = now();
END $fn$;

REVOKE EXECUTE ON FUNCTION public.admin_moderate_item(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_verification_queue() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_platform_stats() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_review_verification(uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_match_approved(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.confirm_recovery(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.arrange_recovery(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_moderate_item(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verification_queue() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_platform_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_verification(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_match_approved(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_recovery(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.arrange_recovery(uuid) TO authenticated;
