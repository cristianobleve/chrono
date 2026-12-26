-- Migration: 20261225010000_rewrite_media_domain.sql
-- Description: Rewrites legacy Supabase Storage public URLs inside Chrono tables to the
-- branded media proxy domain (https://chrono.cristianobleve.com/media/...).

UPDATE public.projects
SET
  cover_url = CASE
    WHEN cover_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(cover_url, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
    ELSE cover_url
  END,
  icon = CASE
    WHEN icon ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(icon, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
    ELSE icon
  END,
  icon_bg = CASE
    WHEN icon_bg ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(icon_bg, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
    ELSE icon_bg
  END,
  description = CASE
    WHEN description ~* 'https?://[^/\s]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(description, 'https?://[^/\s]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'gi')
    ELSE description
  END,
  updated_at = NOW()
WHERE
  cover_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
  OR icon ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
  OR icon_bg ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
  OR description ~* 'https?://[^/\s]+/storage/v1/object/public/chrono-media/';

UPDATE public.accounts
SET
  avatar_url = CASE
    WHEN avatar_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(avatar_url, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
    ELSE avatar_url
  END,
  cover_url = CASE
    WHEN cover_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
      THEN regexp_replace(cover_url, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
    ELSE cover_url
  END
WHERE
  avatar_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/'
  OR cover_url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/';

UPDATE public.workspaces
SET
  icon = regexp_replace(icon, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i'),
  updated_at = NOW()
WHERE icon ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/';

UPDATE public.issues
SET
  description = regexp_replace(description, 'https?://[^/\s]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'gi'),
  updated_at = NOW()
WHERE description ~* 'https?://[^/\s]+/storage/v1/object/public/chrono-media/';

UPDATE public.project_updates
SET
  body = regexp_replace(body, 'https?://[^/\s]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'gi')
WHERE body ~* 'https?://[^/\s]+/storage/v1/object/public/chrono-media/';

UPDATE public.project_links
SET
  url = regexp_replace(url, '^https?://[^/]+/storage/v1/object/public/chrono-media/', 'https://chrono.cristianobleve.com/media/', 'i')
WHERE url ~* '^https?://[^/]+/storage/v1/object/public/chrono-media/';
