export type CloudinaryMediaKind = 'image' | 'video' | 'audio' | 'file'

export function cloudinaryDeliveryUrl(url: string | undefined, kind: CloudinaryMediaKind) {
  if (!url || !url.startsWith('https://res.cloudinary.com/')) return url
  if (kind !== 'image' && kind !== 'video') return url
  const marker = '/upload/'
  const index = url.indexOf(marker)
  if (index < 0) return url
  const transform = kind === 'image' ? 'f_auto,q_auto,dpr_auto' : 'f_auto,q_auto:good'
  return url.slice(0, index + marker.length) + transform + '/' + url.slice(index + marker.length)
}
