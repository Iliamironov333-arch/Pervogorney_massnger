export interface TelegramMiniAppUser { id: number; first_name: string; last_name?: string; username?: string }
export interface TelegramSessionPayload { version: 1; userId: string; telegramUserId: number; issuedAt: number; expiresAt: number }
const encoder = new TextEncoder()
const MAX_INIT_DATA_AGE_SECONDS = 24 * 60 * 60
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60
function toHex(bytes: Uint8Array) { return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('') }
function toBase64Url(bytes: Uint8Array) { let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary).replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_') }
function fromBase64Url(value: string) { const normalized = value.replace(/-/g, '+').replace(/_/g, '/'); const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4); const binary = atob(padded); return Uint8Array.from(binary, character => character.charCodeAt(0)) }
async function importHmacKey(raw: Uint8Array | string) { return crypto.subtle.importKey('raw', typeof raw === 'string' ? encoder.encode(raw) : raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']) }
async function sessionSigningKey(botToken: string) { const rootKey = await importHmacKey(botToken); const derived = await crypto.subtle.sign('HMAC', rootKey, encoder.encode('PervogornyTelegramSession:v1')); return importHmacKey(new Uint8Array(derived)) }
export async function verifyTelegramInitData(rawInitData: string, botToken: string): Promise<TelegramMiniAppUser | null> {
  if (!rawInitData || rawInitData.length > 16384 || !botToken) return null
  try {
    const params = new URLSearchParams(rawInitData); const receivedHash = (params.get('hash') || '').toLowerCase(); const authDate = Number(params.get('auth_date')); const now = Math.floor(Date.now() / 1000)
    if (!/^[a-f0-9]{64}$/.test(receivedHash) || !Number.isSafeInteger(authDate) || authDate > now + 60 || now - authDate > MAX_INIT_DATA_AGE_SECONDS) return null
    const checkString = Array.from(params.entries()).filter(([key]) => key !== 'hash' && key !== 'signature').sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, value]) => key + '=' + value).join('\n')
    const telegramKey = await importHmacKey('WebAppData'); const derivedKey = await crypto.subtle.sign('HMAC', telegramKey, encoder.encode(botToken)); const dataKey = await importHmacKey(new Uint8Array(derivedKey))
    const expectedHash = toHex(new Uint8Array(await crypto.subtle.sign('HMAC', dataKey, encoder.encode(checkString))))
    if (expectedHash.length !== receivedHash.length) return null; let difference = 0; for (let i = 0; i < expectedHash.length; i++) difference |= expectedHash.charCodeAt(i) ^ receivedHash.charCodeAt(i); if (difference !== 0) return null
    const rawUser = params.get('user'); if (!rawUser) return null; const parsed = JSON.parse(rawUser) as Record<string, unknown>; const id = Number(parsed.id); const firstName = typeof parsed.first_name === 'string' ? parsed.first_name.trim() : ''
    if (!Number.isSafeInteger(id) || id <= 0 || !firstName) return null
    return { id, first_name: firstName.slice(0, 64), last_name: typeof parsed.last_name === 'string' ? parsed.last_name.trim().slice(0, 64) : undefined, username: typeof parsed.username === 'string' ? parsed.username.trim().slice(0, 64) : undefined }
  } catch { return null }
}
export async function createTelegramSessionToken(userId: string, telegramUserId: number, botToken: string) { const issuedAt = Math.floor(Date.now() / 1000); const payload: TelegramSessionPayload = { version: 1, userId, telegramUserId, issuedAt, expiresAt: issuedAt + SESSION_TTL_SECONDS }; const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload))); const key = await sessionSigningKey(botToken); const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(encodedPayload))); return encodedPayload + '.' + toBase64Url(signature) }
export async function verifyTelegramSessionToken(token: string, botToken: string): Promise<TelegramSessionPayload | null> {
  if (!token || !botToken || token.length > 4096) return null
  try { const parts = token.split('.'); if (parts.length !== 2) return null; const [encodedPayload, encodedSignature] = parts; const key = await sessionSigningKey(botToken); const valid = await crypto.subtle.verify('HMAC', key, fromBase64Url(encodedSignature), encoder.encode(encodedPayload)); if (!valid) return null; const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(encodedPayload))) as TelegramSessionPayload; const now = Math.floor(Date.now() / 1000); if (payload.version !== 1 || typeof payload.userId !== 'string' || !payload.userId || !Number.isSafeInteger(payload.telegramUserId) || payload.telegramUserId <= 0 || !Number.isSafeInteger(payload.issuedAt) || !Number.isSafeInteger(payload.expiresAt) || payload.expiresAt <= now || payload.expiresAt - payload.issuedAt > SESSION_TTL_SECONDS) return null; return payload } catch { return null }
}