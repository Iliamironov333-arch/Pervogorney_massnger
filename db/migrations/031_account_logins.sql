CREATE TABLE IF NOT EXISTS messenger.account_logins (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  login text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_logins_login_format
    CHECK (login = lower(login) AND login ~ '^[a-z0-9_]{4,24}$')
);
