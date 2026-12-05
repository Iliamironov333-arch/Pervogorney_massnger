ALTER TABLE messenger.messages
  ADD COLUMN IF NOT EXISTS attachment jsonb;

INSERT INTO messenger.update_history (version, title, description, published_at)
VALUES (
  '1.3.0',
  'Медиа и постоянное хранение',
  'Добавлены вложения фото, аудио и видео через Cloudinary; метаданные вложений хранятся в Neon.',
  now()
)
ON CONFLICT (version) DO NOTHING;
