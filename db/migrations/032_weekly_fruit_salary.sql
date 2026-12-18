-- Weekly fruit balance for case rewards. Balances expire after Sunday (ISO week rollover).
CREATE TABLE IF NOT EXISTS messenger.company_weekly_fruits (
  user_id text NOT NULL,
  week_start date NOT NULL,
  fruits integer NOT NULL DEFAULT 0 CHECK (fruits >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);

ALTER TABLE messenger.company_ledger DROP CONSTRAINT IF EXISTS company_ledger_entry_type_check;
ALTER TABLE messenger.company_ledger ADD CONSTRAINT company_ledger_entry_type_check
  CHECK (entry_type = ANY (ARRAY['salary'::text, 'non_work_day'::text, 'manual'::text, 'token_case'::text, 'task_reward'::text, 'leave'::text]));

CREATE OR REPLACE FUNCTION messenger.open_company_token_case(
  p_user_id text, p_week_start date, p_case_number smallint, p_case_type text,
  p_multiplier numeric, p_reward jsonb, p_actor text
) RETURNS boolean
LANGUAGE plpgsql AS $function$
DECLARE v_fruits integer := COALESCE((p_reward->>'fruits')::int, 0);
BEGIN
  INSERT INTO messenger.company_token_cases(user_id,week_start,case_number,case_type,multiplier,reward)
  VALUES(p_user_id,p_week_start,p_case_number,p_case_type,p_multiplier,p_reward)
  ON CONFLICT(user_id,week_start,case_number) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;

  INSERT INTO messenger.company_employees(user_id,profession,fruits,cups,work_percent,emeralds)
  VALUES(p_user_id,ARRAY['Разнорабочий'],v_fruits,COALESCE((p_reward->>'cups')::int,0),100+COALESCE((p_reward->>'percent')::int,0),COALESCE((p_reward->>'emeralds')::int,0))
  ON CONFLICT(user_id) DO UPDATE SET
    fruits=messenger.company_employees.fruits+v_fruits,
    cups=messenger.company_employees.cups+COALESCE((p_reward->>'cups')::int,0),
    work_percent=messenger.company_employees.work_percent+COALESCE((p_reward->>'percent')::int,0),
    emeralds=messenger.company_employees.emeralds+COALESCE((p_reward->>'emeralds')::int,0),
    updated_at=now();

  INSERT INTO messenger.company_weekly_fruits(user_id,week_start,fruits)
  VALUES(p_user_id,p_week_start,v_fruits)
  ON CONFLICT(user_id,week_start) DO UPDATE SET
    fruits=messenger.company_weekly_fruits.fruits+EXCLUDED.fruits,
    updated_at=now();

  INSERT INTO messenger.company_ledger(user_id,entry_type,fruits_delta,cups_delta,percent_delta,note,created_by,emeralds_delta)
  VALUES(p_user_id,'token_case',v_fruits,COALESCE((p_reward->>'cups')::int,0),COALESCE((p_reward->>'percent')::int,0),'Награда из кейса: '||p_case_type,p_actor,COALESCE((p_reward->>'emeralds')::int,0));
  RETURN true;
END
$function$;
