CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE UNIQUE INDEX IF NOT EXISTS player_progress_player_case_uidx
  ON public.player_progress (player_id, case_id);

CREATE TABLE IF NOT EXISTS public.player_accounts (
  username TEXT NOT NULL,
  player_id TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.player_accounts
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS player_accounts_username_lower_idx
  ON public.player_accounts (LOWER(username));

ALTER TABLE public.player_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.player_accounts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.register_player(
  p_username TEXT,
  p_password TEXT,
  p_player_id TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
DECLARE
  v_username TEXT := LOWER(BTRIM(COALESCE(p_username, '')));
BEGIN
  IF v_username !~ '^[a-z0-9_]{3,20}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_USERNAME';
  END IF;

  IF p_password IS NULL
     OR LENGTH(p_password) < 8
     OR OCTET_LENGTH(CONVERT_TO(p_password, 'UTF8')) > 72 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_PASSWORD';
  END IF;

  IF p_player_id IS NULL
     OR p_player_id !~ '^player_([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_PLAYER';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('username:' || v_username)::BIGINT
  );
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('player:' || p_player_id)::BIGINT
  );

  IF EXISTS (
    SELECT 1 FROM public.player_accounts WHERE LOWER(username) = v_username
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'USERNAME_TAKEN';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.player_accounts WHERE player_id = p_player_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'PLAYER_ALREADY_REGISTERED';
  END IF;

  INSERT INTO public.player_profiles (id, display_name)
  VALUES (p_player_id, v_username)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.player_accounts (username, player_id, password_hash)
  VALUES (v_username, p_player_id, CRYPT(p_password, GEN_SALT('bf', 12)));

  RETURN p_player_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.login_player(
  p_username TEXT,
  p_password TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
DECLARE
  v_player_id TEXT;
  v_password_hash TEXT;
  v_is_active BOOLEAN;
BEGIN
  SELECT player_id, password_hash, is_active
  INTO v_player_id, v_password_hash, v_is_active
  FROM public.player_accounts
  WHERE LOWER(username) = LOWER(BTRIM(COALESCE(p_username, '')));

  IF v_password_hash IS NULL
     OR v_is_active IS DISTINCT FROM TRUE
     OR p_password IS NULL
     OR CRYPT(p_password, v_password_hash) <> v_password_hash THEN
    RETURN NULL;
  END IF;

  RETURN v_player_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_player(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.login_player(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_player(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.login_player(TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
