export async function uploadCompanyNewsImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Выберите файл изображения')
  if (file.size > 10 * 1024 * 1024) throw new Error('Изображение не должно превышать 10 МБ')

  const signatureResponse = await fetch('/api/uploads/signature', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resourceType: 'image', purpose: 'company-news' }),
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
  form.append('tags', signature.tags)
  form.append('signature', signature.signature)

  const response = await fetch('https://api.cloudinary.com/v1_1/' + signature.cloudName + '/image/upload', {
    method: 'POST',
    body: form,
  })
  const uploaded = await response.json()
  if (!response.ok || !uploaded.secure_url) {
    throw new Error(uploaded.error?.message || 'Не удалось загрузить изображение')
  }
  return uploaded.secure_url as string
}
