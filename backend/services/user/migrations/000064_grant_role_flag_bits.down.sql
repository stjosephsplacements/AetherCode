SET ROLE aether_user_owner;

REVOKE EXECUTE ON FUNCTION users.flag_bits(text[]) FROM aether_user_app;

RESET ROLE;
