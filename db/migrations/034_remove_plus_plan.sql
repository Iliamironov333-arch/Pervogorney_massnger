-- PLUS was tied to the retired messenger experience and is no longer an available plan.
ALTER TABLE messenger.user_subscriptions
  DROP CONSTRAINT IF EXISTS user_subscriptions_plan_check;
ALTER TABLE messenger.user_subscriptions
  ADD CONSTRAINT user_subscriptions_plan_check
  CHECK (plan = ANY (ARRAY['free'::text, 'pro'::text]));
