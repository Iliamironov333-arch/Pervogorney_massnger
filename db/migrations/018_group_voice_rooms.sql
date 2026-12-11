-- Group voice rooms with peer-to-peer WebRTC signaling.
CREATE TABLE IF NOT EXISTS messenger.voice_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 chat_id uuid NOT NULL REFERENCES messenger.chats(id) ON DELETE CASCADE,
 created_by text NOT NULL,
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS voice_rooms_one_active_per_chat_idx ON messenger.voice_rooms(chat_id) WHERE active=true;
CREATE TABLE IF NOT EXISTS messenger.voice_room_members (
 room_id uuid NOT NULL REFERENCES messenger.voice_rooms(id) ON DELETE CASCADE,
 user_id text NOT NULL,
 joined_at timestamptz NOT NULL DEFAULT now(),
 last_seen_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(room_id,user_id)
);
CREATE TABLE IF NOT EXISTS messenger.voice_room_events (
 id bigserial PRIMARY KEY,
 room_id uuid NOT NULL REFERENCES messenger.voice_rooms(id) ON DELETE CASCADE,
 from_user_id text NOT NULL,
 to_user_id text NOT NULL,
 event_type text NOT NULL CHECK(event_type IN ('offer','answer','candidate','hangup')),
 payload jsonb NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS voice_room_events_recipient_idx ON messenger.voice_room_events(room_id,to_user_id,id);
