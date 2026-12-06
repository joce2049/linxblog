import test from 'node:test'
import assert from 'node:assert/strict'
import { createMediaTarget, mediaRedirectCacheControl, normalizeMediaId } from '../lib/media-cache.mjs'

const now = Date.parse('2026-12-06T00:00:00.000Z')
const url = 'https://example.com/cover.png'

test('Notion-hosted media carries its actual expiry while external media remains cacheable', () => {
  assert.deepEqual(createMediaTarget({ file: { url, expiry_time: '2026-12-06T01:00:00.000Z' } }), {
    url,
    expiresAt: now + 3_600_000,
  })
  assert.deepEqual(createMediaTarget({ external: { url } }), { url, expiresAt: null })
  assert.equal(createMediaTarget({ file: {} }), null)
})

test('a fresh or external target keeps the existing cache durations', () => {
  const expected = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=60'
  assert.equal(mediaRedirectCacheControl(now + 3_600_000, now), expected)
  assert.equal(mediaRedirectCacheControl(null, now), expected)
})

test('browser and CDN lifetimes fit within the remaining signed URL lifetime', () => {
  const cacheControl = mediaRedirectCacheControl(now + 1_530_000, now)
  const values = Object.fromEntries([...cacheControl.matchAll(/([\w-]+)=(\d+)/g)]
    .map(([, key, value]) => [key, Number(value)]))
  assert.equal(values['max-age'], 300)
  assert.ok(values['s-maxage'] < 1800)
  assert.ok(values['s-maxage'] + 2 * values['max-age'] + (values['stale-while-revalidate'] ?? 0) <= 1470)
})

test('unknown expiry skips caching and expired or nearly expired targets are rejected', () => {
  assert.equal(mediaRedirectCacheControl(createMediaTarget({ file: { url } }).expiresAt, now), 'no-store')
  assert.equal(mediaRedirectCacheControl(now + 59_000, now), null)
  assert.equal(mediaRedirectCacheControl(now - 1_000, now), null)
})

test('media IDs accept legacy compact UUIDs and reject malformed inputs', () => {
  assert.equal(normalizeMediaId('AABBCCDDEEFF11223344556677889900'), 'aabbccdd-eeff-1122-3344-556677889900')
  assert.equal(normalizeMediaId('aabbccdd-eeff-1122-3344-556677889900'), 'aabbccdd-eeff-1122-3344-556677889900')
  assert.equal(normalizeMediaId('aabbccdd-eeff-1122-3344-55667788990-'), null)
  assert.equal(normalizeMediaId('hello'), null)
})
