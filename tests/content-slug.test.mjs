import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const filename = fileURLToPath(new URL('../lib/utils.ts', import.meta.url))
const { outputText } = ts.transpileModule(readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  fileName: filename,
})
const utils = { exports: {} }
new Function('require', 'module', 'exports', outputText)(createRequire(filename), utils, utils.exports)
const { findContentBySlug, generateArticleUrl, generateResourceUrl } = utils.exports

const article = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  title: '大疆 Pocket 4/4P｜5 款免费电影感调色LUTs',
}

test('article and resource slugs match both decoded paths and percent-encoded production params', () => {
  for (const [prefix, generateUrl] of [
    ['article', generateArticleUrl],
    ['resource', generateResourceUrl],
  ]) {
    const slug = generateUrl(article.title, article.id).split('/').at(-1)
    const encoded = encodeURIComponent(slug)
    const lowerCaseEscapes = encoded.replace(/%[0-9A-F]{2}/g, (escape) => escape.toLowerCase())

    for (const param of [slug, encoded, lowerCaseEscapes, encodeURIComponent(encoded)]) {
      assert.equal(findContentBySlug([article], param, prefix), article, param)
    }
  }
})

test('encoded legacy titles match and literal percent characters do not throw', () => {
  const legacy = { ...article, title: '进度 50%（旧标题）' }
  assert.equal(findContentBySlug([legacy], legacy.title, 'article'), legacy)
  assert.equal(findContentBySlug([legacy], encodeURIComponent(legacy.title), 'article'), legacy)
  assert.equal(findContentBySlug([legacy], '%E5%ZZ', 'article'), undefined)
})

test('numeric and truncated slugs and UUID aliases continue to resolve', () => {
  for (const title of ['12345', '中文标题'.repeat(40)]) {
    const entry = { ...article, title }
    const slug = generateArticleUrl(title, article.id).split('/').at(-1)
    assert.equal(findContentBySlug([entry], slug, 'article'), entry)
    assert.equal(findContentBySlug([entry], article.id.replace(/-/g, '').toUpperCase(), 'article'), entry)
  }
})
