CREATE TABLE IF NOT EXISTS messenger.company_token_wallets (
 user_id text PRIMARY KEY, week_start date NOT NULL DEFAULT date_trunc('week',(now() AT TIME ZONE 'Asia/Yekaterinburg'))::date,
 progress_tokens integer NOT NULL DEFAULT 0 CHECK(progress_tokens>=0), week_number smallint NOT NULL DEFAULT 1 CHECK(week_number BETWEEN 1 AND 5),
 week_valid boolean NOT NULL DEFAULT true, active_days smallint NOT NULL DEFAULT 0 CHECK(active_days BETWEEN 0 AND 5), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messenger.company_token_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id text NOT NULL, amount integer NOT NULL CHECK(amount>0),
 source text NOT NULL, source_id text NOT NULL, created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,source,source_id)
);
CREATE INDEX IF NOT EXISTS company_token_events_user_created_idx ON messenger.company_token_events(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS messenger.company_token_daily (
 user_id text NOT NULL, activity_date date NOT NULL, tokens_earned integer NOT NULL DEFAULT 0, PRIMARY KEY(user_id,activity_date)
);
CREATE TABLE IF NOT EXISTS messenger.company_token_cases (
 user_id text NOT NULL, week_start date NOT NULL, case_number smallint NOT NULL CHECK(case_number BETWEEN 1 AND 5),
 case_type text NOT NULL CHECK(case_type IN ('bronze','silver','gold','diamond')), multiplier numeric(3,1) NOT NULL CHECK(multiplier BETWEEN 1.0 AND 5.0),
 reward jsonb NOT NULL, opened_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,week_start,case_number)
);
ALTER TABLE messenger.company_tasks ADD COLUMN IF NOT EXISTS tokens_reward integer NOT NULL DEFAULT 0 CHECK(tokens_reward>=0);
CREATE OR REPLACE FUNCTION messenger.rollover_company_token_wallet(p_user_id text)
RETURNS void LANGUAGE plpgsql AS $
DECLARE v_week date := date_trunc('week',(now() AT TIME ZONE 'Asia/Yekaterinburg'))::date;
 v_today date := (now() AT TIME ZONE 'Asia/Yekaterinburg')::date;
BEGIN
 INSERT INTO messenger.company_token_wallets(user_id,week_start) VALUES(p_user_id,v_week) ON CONFLICT(user_id) DO NOTHING;
 UPDATE messenger.company_token_wallets SET
  week_number=CASE WHEN week_start<v_week THEN CASE WHEN week_valid AND active_days=5 THEN LEAST(5,week_number+1) ELSE 1 END ELSE week_number END,
  progress_tokens=CASE WHEN week_start<v_week THEN 0 ELSE progress_tokens END,
  active_days=CASE WHEN week_start<v_week THEN (SELECT COUNT(*)::smallint FROM messenger.company_token_daily d WHERE d.user_id=p_user_id AND d.activity_date>=v_week AND d.activity_date<v_today AND EXTRACT(ISODOW FROM d.activity_date) BETWEEN 1 AND 5 AND d.tokens_earned>0) ELSE active_days END,
  week_valid=CASE WHEN week_start<v_week THEN true ELSE week_valid END,
  week_start=v_week,updated_at=now()
 WHERE user_id=p_user_id AND week_start<v_week;
 IF v_today>v_week AND EXISTS(
  SELECT 1 FROM generate_series(v_week,v_today-1,interval '1 day') g(day)
  WHERE EXTRACT(ISODOW FROM g.day) BETWEEN 1 AND 5
   AND NOT EXISTS(SELECT 1 FROM messenger.company_token_daily d WHERE d.user_id=p_user_id AND d.activity_date=g.day::date AND d.tokens_earned>0)
 ) THEN
  UPDATE messenger.company_token_wallets SET progress_tokens=0,week_valid=false,week_number=1,updated_at=now() WHERE user_id=p_user_id;
 END IF;
END $;
CREATE OR REPLACE FUNCTION messenger.award_company_tokens(p_user_id text,p_amount integer,p_source text,p_source_id text,p_actor text)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v_date date := (now() AT TIME ZONE 'Asia/Yekaterinburg')::date;
 v_day_exists boolean;
BEGIN
 IF p_amount<=0 THEN RETURN false; END IF;
 PERFORM messenger.rollover_company_token_wallet(p_user_id);
 INSERT INTO messenger.company_token_events(user_id,amount,source,source_id,created_by)
 VALUES(p_user_id,p_amount,p_source,p_source_id,p_actor) ON CONFLICT(user_id,source,source_id) DO NOTHING;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT EXISTS(SELECT 1 FROM messenger.company_token_daily WHERE user_id=p_user_id AND activity_date=v_date) INTO v_day_exists;
 INSERT INTO messenger.company_token_daily(user_id,activity_date,tokens_earned) VALUES(p_user_id,v_date,p_amount)
 ON CONFLICT(user_id,activity_date) DO UPDATE SET tokens_earned=messenger.company_token_daily.tokens_earned+EXCLUDED.tokens_earned;
 UPDATE messenger.company_token_wallets SET progress_tokens=LEAST(500,progress_tokens+p_amount),
  active_days=CASE WHEN NOT v_day_exists AND EXTRACT(ISODOW FROM v_date) BETWEEN 1 AND 5 THEN LEAST(5,active_days+1) ELSE active_days END,
  updated_at=now() WHERE user_id=p_user_id;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION messenger.reset_company_token_day()
RETURNS integer LANGUAGE plpgsql AS $
DECLARE v_date date := (now() AT TIME ZONE 'Asia/Yekaterinburg')::date; v_count integer:=0;
BEGIN
 IF EXTRACT(ISODOW FROM v_date) BETWEEN 1 AND 5 THEN
  UPDATE messenger.company_token_wallets w SET progress_tokens=0,week_valid=false,week_number=1,updated_at=now()
  WHERE w.week_start=date_trunc('week',v_date::timestamp)::date
   AND NOT EXISTS(SELECT 1 FROM messenger.company_token_daily d WHERE d.user_id=w.user_id AND d.activity_date=v_date AND d.tokens_earned>0);
  GET DIAGNOSTICS v_count=ROW_COUNT;
 END IF;
 RETURN v_count;
END $;
CREATE OR REPLACE FUNCTION messenger.open_company_token_case(p_user_id text,p_week_start date,p_case_number smallint,p_case_type text,p_multiplier numeric,p_reward jsonb,p_actor text)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO messenger.company_token_cases(user_id,week_start,case_number,case_type,multiplier,reward)
 VALUES(p_user_id,p_week_start,p_case_number,p_case_type,p_multiplier,p_reward)
 ON CONFLICT(user_id,week_start,case_number) DO NOTHING;
 IF NOT FOUND THEN RETURN false; END IF;
 INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,emeralds)
 VALUES(p_user_id,ARRAY['Разнорабочий'],COALESCE((p_reward->>'fruits')::int,0),COALESCE((p_reward->>'cups')::int,0),100+COALESCE((p_reward->>'percent')::int,0),COALESCE((p_reward->>'emeralds')::int,0))
 ON CONFLICT(user_id) DO UPDATE SET fruits=messenger.company_employees.fruits+COALESCE((p_reward->>'fruits')::int,0),
 cups=messenger.company_employees.cups+COALESCE((p_reward->>'cups')::int,0),
 work_percent=messenger.company_employees.work_percent+COALESCE((p_reward->>'percent')::int,0),
 emeralds=messenger.company_employees.emeralds+COALESCE((p_reward->>'emeralds')::int,0),updated_at=now();
 INSERT INTO messenger.company_ledger(user_id,entry_type,fruits_delta,cups_delta,percent_delta,note,created_by,emeralds_delta)
 VALUES(p_user_id,'token_case',COALESCE((p_reward->>'fruits')::int,0),COALESCE((p_reward->>'cups')::int,0),COALESCE((p_reward->>'percent')::int,0),'Награда из кейса: '||p_case_type,p_actor,COALESCE((p_reward->>'emeralds')::int,0));
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION messenger.review_company_task(p_assignment_id uuid,p_decision text,p_reviewer text)
RETURNS integer LANGUAGE plpgsql AS $$
DECLARE v_task_id uuid; v_rewards jsonb; v_tokens integer; v_user text; v_count integer:=0;
 v_cups integer; v_percent integer; v_emeralds integer;
BEGIN
 SELECT a.task_id,t.extra_rewards,t.tokens_reward INTO v_task_id,v_rewards,v_tokens
 FROM messenger.company_task_assignments a JOIN messenger.company_tasks t ON t.id=a.task_id
 WHERE a.id=p_assignment_id AND a.status='submitted' FOR UPDATE OF a;
 IF v_task_id IS NULL THEN RETURN 0; END IF;
 IF p_decision='approve' THEN
  v_cups:=COALESCE((v_rewards->>'cups')::int,0); v_percent:=COALESCE((v_rewards->>'percent')::int,0); v_emeralds:=COALESCE((v_rewards->>'emeralds')::int,0);
  FOR v_user IN UPDATE messenger.company_task_assignments SET status='completed',reviewed_at=now(),reviewed_by=p_reviewer,review_note=''
   WHERE task_id=v_task_id AND status='submitted' RETURNING user_id LOOP
   INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,emeralds)
   VALUES(v_user,ARRAY['Разнорабочий'],0,v_cups,100+v_percent,v_emeralds)
   ON CONFLICT(user_id) DO UPDATE SET cups=messenger.company_employees.cups+v_cups,
    work_percent=messenger.company_employees.work_percent+v_percent,emeralds=messenger.company_employees.emeralds+v_emeralds,updated_at=now();
   INSERT INTO messenger.company_ledger(user_id,entry_type,cups_delta,percent_delta,note,created_by,emeralds_delta)
   VALUES(v_user,'task_reward',v_cups,v_percent,'Награда за подтверждённое общее задание',p_reviewer,v_emeralds);
   IF v_tokens>0 THEN PERFORM messenger.award_company_tokens(v_user,v_tokens,'task',v_task_id::text,p_reviewer); END IF;
   v_count:=v_count+1;
  END LOOP;
 ELSE
  UPDATE messenger.company_task_assignments SET status='rejected',reviewed_at=now(),reviewed_by=p_reviewer,review_note='Возвращено владельцем на доработку'
  WHERE task_id=v_task_id AND status='submitted';
 END IF;
 RETURN v_count;
END $$;
