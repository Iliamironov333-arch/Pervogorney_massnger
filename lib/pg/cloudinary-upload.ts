import type { MessageAttachment } from '@/lib/pg/types'

const RETENTION_TAG = 'pervogorny_messenger_ttl30'

export async function uploadCloudinaryAttachment(file: File): Promise<MessageAttachment> {
  const isImage = file.type.startsWith('image/')
  const isVideo = file.type.startsWith('video/')
  const isAudio = file.type.startsWith('audio/')
  if (!isImage && !isVideo && !isAudio) {
    throw new Error('Можно прикрепить фото, аудио или видео')
  }

  const limit = isImage ? 10 * 1024 * 1024 : 100 * 1024 * 1024
  if (file.size > limit) {
    throw new Error(isImage ? 'Фото должно быть не больше 10 МБ' : 'Аудио или видео должно быть не больше 100 МБ')
  }

  const resourceType = isImage ? 'image' : 'video'
  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType }),
    cache: 'no-store',
  })
  const signature = await signatureResponse.json()
  if (!signatureResponse.ok) throw new Error(signature.error || 'Не удалось подготовить загрузку')

  const form = new FormData()
  form.append('file', file)
  form.append('backup', 'false')
  form.append('api_key', signature.apiKey)
  form.append('timestamp', String(signature.timestamp))
  form.append('folder', signature.folder)
  form.append('tags', signature.tags || RETENTION_TAG)
  form.append('signature', signature.signature)

  const uploadResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${signature.cloudName}/${resourceType}/upload`,
    { method: 'POST', body: form },
  )
  const uploaded = await uploadResponse.json()
  if (!uploadResponse.ok || !uploaded.secure_url || !uploaded.public_id) {
    throw new Error(uploaded.error?.message || 'Cloudinary не принял файл')
  }

  return {
    type: isImage ? 'image' : isAudio ? 'audio' : 'video',
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    assetFolder: uploaded.asset_folder || signature.folder,
    resourceType,
    format: uploaded.format,
    name: file.name,
    bytes: uploaded.bytes ?? file.size,
  }
}
