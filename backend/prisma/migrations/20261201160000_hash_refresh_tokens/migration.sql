-- Previous releases stored opaque UUID refresh tokens in plaintext.
-- New releases store lowercase SHA-256 hex digests (64 characters).
-- Remove only legacy plaintext entries; already-hashed sessions remain valid.
DELETE FROM "refresh_tokens"
WHERE "token" !~ '^[0-9a-f]{64}$';
