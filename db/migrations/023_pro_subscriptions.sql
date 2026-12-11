-- PRO entitlement foundation. Preview access stays open until subscription checkout is launched.
CREATE TABLE IF NOT EXISTS messenger.user_subscriptions (
  user_id text PRIMARY KEY,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro')),
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive','active','grace','canceled','expired')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','app_store','google_play','web')),
  started_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_subscriptions_status_expiry_idx
  ON messenger.user_subscriptions(status, expires_at);
