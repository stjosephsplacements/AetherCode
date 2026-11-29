SET ROLE aether_user_owner;

-- 000039 revoked users.flag_bits from PUBLIC and the role endpoints that came in 000040 never
-- granted it back, so the application could not encode a permission list: creating or editing a
-- college role and putting an overwrite failed with "permission denied for function flag_bits".
-- The function only reads users.permission_flags, which the application may already select.
GRANT EXECUTE ON FUNCTION users.flag_bits(text[]) TO aether_user_app;

RESET ROLE;
