ALTER TABLE public.player_accounts
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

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

NOTIFY pgrst, 'reload schema';

CREATE OR REPLACE FUNCTION public.protect_player_reward_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF CURRENT_USER IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.coins := OLD.coins;
      NEW.stars := OLD.stars;
      NEW.level := OLD.level;
      NEW.rank := OLD.rank;
    ELSE
      NEW.coins := 1000;
      NEW.stars := 0;
      NEW.level := 1;
      NEW.rank := 'Thanh tra tập sự';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_player_reward_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS player_profiles_protect_rewards ON public.player_profiles;
CREATE TRIGGER player_profiles_protect_rewards
  BEFORE INSERT OR UPDATE ON public.player_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_player_reward_fields();

ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.reward_claims FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS reward_claims_player_key_idx
  ON public.reward_claims (player_id, claim_key);

DO $$
DECLARE
  v_function REGPROCEDURE;
BEGIN
  FOR v_function IN
    SELECT p.oid::REGPROCEDURE
    FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'claim_reward_once'
  LOOP
    EXECUTE FORMAT(
      'REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role',
      v_function
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_player_wallet_action(
  p_player_id TEXT,
  p_action TEXT,
  p_claim_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pg_temp
AS $$
DECLARE
  v_claim_key TEXT;
  v_parts TEXT[];
  v_claimed BOOLEAN;
  v_eligible BOOLEAN := FALSE;
  v_coins_delta INTEGER := 0;
  v_stars_delta INTEGER := 0;
  v_energy_delta INTEGER := 0;
  v_coins INTEGER;
  v_stars INTEGER;
  v_energy INTEGER;
  v_max_energy INTEGER;
  v_new_coins INTEGER;
  v_new_stars INTEGER;
  v_new_energy INTEGER;
  v_level INTEGER;
  v_rank TEXT;
BEGIN
  IF p_player_id IS NULL
     OR p_player_id !~ '^player_([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_PLAYER';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.player_accounts
    WHERE player_id = p_player_id
      AND is_active IS TRUE
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '28000', MESSAGE = 'ACCOUNT_INACTIVE';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('wallet:' || p_player_id)::BIGINT
  );

  SELECT coins, stars, energy, max_energy
  INTO v_coins, v_stars, v_energy, v_max_energy
  FROM public.player_profiles
  WHERE id = p_player_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'PLAYER_PROFILE_NOT_FOUND';
  END IF;

  IF p_action = 'game_reward' THEN
    IF p_claim_key IS NULL OR LENGTH(p_claim_key) > 200 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CLAIM';
    END IF;
    v_claim_key := p_claim_key;

    SELECT EXISTS (
      SELECT 1
      FROM public.reward_claims
      WHERE player_id = p_player_id
        AND claim_key = v_claim_key
    )
    INTO v_claimed;

    IF v_claimed THEN
      RETURN JSONB_BUILD_OBJECT(
        'claimed', FALSE,
        'already_claimed', TRUE,
        'coins', COALESCE(v_coins, 0),
        'stars', COALESCE(v_stars, 0),
        'energy', COALESCE(v_energy, 0),
        'max_energy', COALESCE(v_max_energy, 120)
      );
    END IF;

    v_parts := STRING_TO_ARRAY(v_claim_key, ':');
    IF ARRAY_LENGTH(v_parts, 1) <> 3
       OR v_parts[1] = ''
       OR v_parts[3] = '' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CLAIM';
    END IF;

    IF v_parts[2] = 'clue' THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.clues c
        JOIN public.player_progress pp ON pp.case_id = c.case_id
        WHERE pp.player_id = p_player_id
          AND c.case_id = v_parts[1]
          AND c.id = v_parts[3]
          AND COALESCE(pp.found_clues, '[]'::JSONB) @> JSONB_BUILD_ARRAY(c.id)
      )
      INTO v_eligible;
      v_coins_delta := 100;
    ELSIF v_parts[2] = 'interrogate' AND v_parts[3] = 'confess' THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.player_progress pp
        WHERE pp.player_id = p_player_id
          AND pp.case_id = v_parts[1]
          AND pp.stress_level >= 100
      )
      INTO v_eligible;
      v_stars_delta := 20;
    ELSIF v_parts[2] = 'timeline' AND v_parts[3] = 'solved' THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.player_progress pp
        WHERE pp.player_id = p_player_id
          AND pp.case_id = v_parts[1]
          AND pp.timeline_done IS TRUE
      )
      INTO v_eligible;
      v_coins_delta := 1000;
      v_stars_delta := 50;
    ELSE
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CLAIM';
    END IF;

    IF NOT v_eligible THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'CLAIM_NOT_EARNED';
    END IF;
  ELSIF p_action = 'daily' THEN
    v_claim_key := 'daily:' ||
      TO_CHAR((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE, 'YYYY-MM-DD');
    v_coins_delta := 300;
    v_stars_delta := 20;
  ELSIF p_action = 'mail_gift' THEN
    v_claim_key := 'mail_gift:v1';
    v_coins_delta := 500;
    v_energy_delta := 20;

    SELECT EXISTS (
      SELECT 1
      FROM public.reward_claims
      WHERE player_id = p_player_id
        AND claim_key = v_claim_key
    )
    INTO v_claimed;

    IF v_claimed THEN
      RETURN JSONB_BUILD_OBJECT(
        'claimed', FALSE,
        'already_claimed', TRUE,
        'coins', COALESCE(v_coins, 0),
        'stars', COALESCE(v_stars, 0),
        'energy', COALESCE(v_energy, 0),
        'max_energy', COALESCE(v_max_energy, 120)
      );
    END IF;

    IF COALESCE(v_stars, 0) >= 100 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'MAIL_GIFT_EXPIRED';
    END IF;
  ELSIF p_action = 'buy_energy' THEN
    IF p_claim_key IS NULL
       OR p_claim_key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_CLAIM';
    END IF;
    v_claim_key := 'energy_purchase:' || LOWER(p_claim_key);
    v_coins_delta := -200;
    v_energy_delta := 30;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INVALID_ACTION';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.reward_claims
    WHERE player_id = p_player_id
      AND claim_key = v_claim_key
  )
  INTO v_claimed;

  IF v_claimed THEN
    RETURN JSONB_BUILD_OBJECT(
      'claimed', FALSE,
      'already_claimed', TRUE,
      'coins', COALESCE(v_coins, 0),
      'stars', COALESCE(v_stars, 0),
      'energy', COALESCE(v_energy, 0),
      'max_energy', COALESCE(v_max_energy, 120)
    );
  END IF;

  IF p_action = 'buy_energy' THEN
    IF COALESCE(v_energy, 0) >= COALESCE(v_max_energy, 120) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'ENERGY_FULL';
    END IF;
    IF COALESCE(v_coins, 0) < 200 THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'INSUFFICIENT_COINS';
    END IF;
  END IF;

  v_new_coins := COALESCE(v_coins, 0) + v_coins_delta;
  v_new_stars := COALESCE(v_stars, 0) + v_stars_delta;
  v_new_energy := LEAST(
    COALESCE(v_max_energy, 120),
    COALESCE(v_energy, 0) + v_energy_delta
  );
  v_level := GREATEST(v_new_stars, 0) / 100 + 1;
  v_rank := CASE
    WHEN v_level >= 15 THEN 'Huyền thoại Phá án'
    WHEN v_level >= 10 THEN 'Trưởng ban Điều tra'
    WHEN v_level >= 7 THEN 'Thám tử Kỳ cựu'
    WHEN v_level >= 4 THEN 'Điều tra viên Chính'
    WHEN v_level >= 2 THEN 'Điều tra viên'
    ELSE 'Thanh tra tập sự'
  END;

  UPDATE public.player_profiles
  SET coins = v_new_coins,
      stars = v_new_stars,
      energy = v_new_energy,
      level = v_level,
      rank = v_rank,
      updated_at = NOW()
  WHERE id = p_player_id;

  INSERT INTO public.reward_claims (
    player_id,
    claim_key,
    coins_added,
    stars_added
  )
  VALUES (
    p_player_id,
    v_claim_key,
    v_coins_delta,
    v_stars_delta
  );

  RETURN JSONB_BUILD_OBJECT(
    'claimed', TRUE,
    'already_claimed', FALSE,
    'coins', v_new_coins,
    'stars', v_new_stars,
    'energy', v_new_energy,
    'max_energy', COALESCE(v_max_energy, 120)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.apply_player_wallet_action(TEXT, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_player_wallet_action(TEXT, TEXT, TEXT)
  TO service_role;

NOTIFY pgrst, 'reload schema';

