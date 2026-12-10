/*
# Create item-images storage bucket

1. Purpose
- Public storage bucket `item-images` holds uploaded photos for lost/found reports.
- Files are stored per-user at `<user_id>/<filename>` so ownership can be enforced.

2. Security
- Public bucket: anyone can VIEW images (needed for the public Explore page).
- Only authenticated users can upload, and only into their own top-level folder.
- Owners can update/delete their own uploads; no cross-user writes.
- Grants on storage.objects for anon + authenticated as required by the storage API.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('item-images', 'item-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "item_images_public_read" ON storage.objects;
CREATE POLICY "item_images_public_read"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'item-images');

DROP POLICY IF EXISTS "item_images_own_upload" ON storage.objects;
CREATE POLICY "item_images_own_upload"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'item-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "item_images_own_update" ON storage.objects;
CREATE POLICY "item_images_own_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'item-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'item-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "item_images_own_delete" ON storage.objects;
CREATE POLICY "item_images_own_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'item-images'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
