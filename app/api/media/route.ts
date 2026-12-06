import { APIResponseError } from '@notionhq/client'
import { NextRequest, NextResponse } from 'next/server'
import { mediaRedirectCacheControl, normalizeMediaId } from '@/lib/media-cache.mjs'
import { getFreshImageUrl, getFreshBlockMediaUrl, getFreshImageUrlMap } from '@/lib/notion'

type MediaTarget = NonNullable<Awaited<ReturnType<typeof getFreshImageUrl>>>

// Vercel 与 Cloudflare 缓存跳转响应，文件由媒体源直接传输。
const SUCCESS_TTL_MS = 10 * 60 * 1000
const RESOLVE_TTL_MS = 30 * 60 * 1000
const MAX_RESOLVED_MEDIA = 1024
const lastResolved = new Map<string, { target: MediaTarget; at: number }>()

// 整库封面映射的进程内缓存 + 并发合并
const COVER_MAP_TTL_MS = 5 * 60 * 1000
let coverMap: Awaited<ReturnType<typeof getFreshImageUrlMap>> | null = null
let coverMapAt = 0
let coverMapInFlight: Promise<void> | null = null

async function ensureCoverMap() {
  if (coverMap && Date.now() - coverMapAt < COVER_MAP_TTL_MS) return
  if (!coverMapInFlight) {
    coverMapInFlight = getFreshImageUrlMap()
      .then((map) => {
        coverMap = map
        coverMapAt = Date.now()
      })
      .catch((error) => {
        console.error('Error warming cover map:', error instanceof Error ? error.message : error)
      })
      .finally(() => {
        coverMapInFlight = null
      })
  }
  await coverMapInFlight
}

async function resolveCover(pageId: string, version: number): Promise<MediaTarget | null> {
  await ensureCoverMap()
  const cover = coverMap?.get(pageId)
  if (cover && Date.now() - coverMapAt < COVER_MAP_TTL_MS
    && cover.expiresAt !== undefined && mediaRedirectCacheControl(cover.expiresAt)
    && (!Number.isFinite(version) || cover.editedAt >= version)) {
    return cover
  }
  return getFreshImageUrl(pageId)
}

function redirectTo(target: MediaTarget) {
  const cacheControl = mediaRedirectCacheControl(target.expiresAt)
  if (!cacheControl) return null
  const response = NextResponse.redirect(target.url, 302)
  response.headers.set('Cache-Control', cacheControl)
  return response
}

function mediaError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const pageId = searchParams.get('page')
  const rawId = pageId || searchParams.get('block')
  const id = rawId && normalizeMediaId(rawId)

  if (!id) return mediaError('A valid page or block ID is required', 400)

  const version = Date.parse(searchParams.get('v') ?? '')
  const cacheKey = [pageId ? 'page' : 'block', id, version].join(':')
  const cached = lastResolved.get(cacheKey)
  if (cached && Date.now() - cached.at < SUCCESS_TTL_MS) {
    const response = redirectTo(cached.target)
    if (response) return response
  }

  try {
    const target = pageId ? await resolveCover(id, version) : await getFreshBlockMediaUrl(id)
    if (!target) {
      lastResolved.delete(cacheKey)
      return mediaError('No media for this id', 404)
    }

    const response = redirectTo(target)
    if (!response) return mediaError('Media signature has expired', 502)

    lastResolved.delete(cacheKey)
    if (target.expiresAt !== undefined) {
      if (lastResolved.size >= MAX_RESOLVED_MEDIA) {
        const oldest = lastResolved.keys().next()
        if (!oldest.done) lastResolved.delete(oldest.value)
      }
      lastResolved.set(cacheKey, { target, at: Date.now() })
    }

    return response
  } catch (error) {
    if (error instanceof APIResponseError && (error.status === 403 || error.status === 404)) {
      lastResolved.delete(cacheKey)
      return mediaError('No media for this id', 404)
    }
    if (cached && Date.now() - cached.at < RESOLVE_TTL_MS) {
      const response = redirectTo(cached.target)
      if (response) return response
    }
    console.error('Error resolving media url:', error instanceof Error ? error.message : error)
    return mediaError('Failed to resolve media url', 502)
  }
}
