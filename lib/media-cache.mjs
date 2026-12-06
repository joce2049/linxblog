const MAX_BROWSER_AGE = 300
const MAX_VERCEL_AGE = 1800
const MAX_REVALIDATE_AGE = 60
const SIGNATURE_BUFFER = 60

/** @param {{ file?: { url?: string, expiry_time?: string }, external?: { url?: string }} | null | undefined} media */
export function createMediaTarget(media) {
  if (media?.file?.url) {
    const expiresAt = Date.parse(media.file.expiry_time ?? '')
    return { url: media.file.url, expiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined }
  }
  if (media?.external?.url) return { url: media.external.url, expiresAt: null }
  return null
}

/** @param {number | null | undefined} expiresAt */
export function mediaRedirectCacheControl(expiresAt, now = Date.now()) {
  if (expiresAt === undefined) return 'no-store'

  const available = expiresAt === null ? Infinity : Math.floor((expiresAt - now) / 1000) - SIGNATURE_BUFFER
  if (available < 1) return null

  // Cloudflare and the browser each consume up to max-age after the Vercel cache.
  const browserAge = Math.min(MAX_BROWSER_AGE, Math.floor(available / 3))
  const vercelAge = Math.min(MAX_VERCEL_AGE, available - 2 * browserAge)
  const revalidateAge = Math.min(MAX_REVALIDATE_AGE, available - vercelAge - 2 * browserAge)
  const cacheControl = `public, max-age=${browserAge}, s-maxage=${vercelAge}`
  return revalidateAge > 0 ? `${cacheControl}, stale-while-revalidate=${revalidateAge}` : cacheControl
}

/** @param {string} id */
export function normalizeMediaId(id) {
  if (!/^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(id)) return null
  return id.toLowerCase().replace(/-/g, '').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}
