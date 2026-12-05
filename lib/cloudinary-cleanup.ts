type CloudinaryEnv = {
  CLOUDINARY_CLOUD_NAME?: string
  CLOUDINARY_API_KEY?: string
  CLOUDINARY_API_SECRET?: string
}

type SearchResource = {
  public_id: string
  resource_type: 'image' | 'video' | 'raw'
  created_at?: string
}

const RETENTION_TAG = 'pervogorny_messenger_ttl30'
const MAX_DELETE_PER_RUN = 100

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function signDestroy(publicId: string, timestamp: number, secret: string) {
  const params = `invalidate=true&public_id=${publicId}&timestamp=${timestamp}`
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(params + secret))
  return toHex(digest)
}

async function cloudinaryFetch(url: string, init: RequestInit, apiKey: string, apiSecret: string) {
  const authorization = btoa(`${apiKey}:${apiSecret}`)
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Basic ${authorization}`,
      ...(init.headers || {}),
    },
  })
  const data = await response.json() as Record<string, any>
  if (!response.ok) {
    throw new Error(`Cloudinary API ${response.status}: ${data.error?.message || 'request failed'}`)
  }
  return data
}

export async function purgeExpiredCloudinaryMedia(env: CloudinaryEnv) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME
  const apiKey = env.CLOUDINARY_API_KEY
  const apiSecret = env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary cleanup secrets are not configured on this Worker')
  }

  let deleted = 0
  for (let page = 0; page < 10 && deleted < MAX_DELETE_PER_RUN; page += 1) {
    const searchBody = new URLSearchParams({
      expression: `tags=${RETENTION_TAG} AND created_at<30d`,
      max_results: String(Math.min(100, MAX_DELETE_PER_RUN - deleted)),
      sort_by: '[{"created_at":"asc"}]',
    })
    const search = await cloudinaryFetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/resources/search`,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: searchBody },
      apiKey,
      apiSecret,
    )
    const resources = (Array.isArray(search.resources) ? search.resources : []) as SearchResource[]
    if (resources.length === 0) break

    for (const resource of resources) {
      if (deleted >= MAX_DELETE_PER_RUN) break
      if (!resource.public_id || (resource.resource_type !== 'image' && resource.resource_type !== 'video')) continue

      const timestamp = Math.floor(Date.now() / 1000)
      const signature = await signDestroy(resource.public_id, timestamp, apiSecret)
      const body = new URLSearchParams({
        public_id: resource.public_id,
        timestamp: String(timestamp),
        api_key: apiKey,
        signature,
        invalidate: 'true',
      })
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/${resource.resource_type}/destroy`,
        { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body },
      )
      const result = await response.json() as { result?: string; error?: { message?: string } }
      if (!response.ok || result.result !== 'ok' && result.result !== 'not found') {
        throw new Error(`Cloudinary delete failed for ${resource.public_id}: ${result.error?.message || result.result || response.status}`)
      }
      if (result.result === 'ok') deleted += 1
    }

    if (!search.next_cursor) break
    // Re-query the oldest matching assets on the next pass so successful deletions are not revisited.
  }

  console.log(`Cloudinary retention cleanup deleted ${deleted} expired assets`)
  return { deleted }
}
