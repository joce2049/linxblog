import type { MetadataRoute } from 'next'
import { getDatabase, getCategories, getResourcesDatabase } from '@/lib/notion'
import { generateArticleUrl, generateResourceUrl } from '@/lib/utils'
import { siteConfig } from '@/config/site'

export const revalidate = 300

interface SitemapEntry {
  id: string
  title: string
  date: string
  lastEditedTime?: string
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url
  const generatedAt = new Date()
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: generatedAt,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/articles`,
      lastModified: generatedAt,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/resources`,
      lastModified: generatedAt,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/categories`,
      lastModified: generatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tags`,
      lastModified: generatedAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: generatedAt,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/search`,
      lastModified: generatedAt,
      changeFrequency: 'daily',
      priority: 0.7,
    },
  ]

  try {
    const [articles, categories, resources] = await Promise.all([
      getDatabase(),
      getCategories(),
      getResourcesDatabase(),
    ])

    // 模拟文章使用数字 ID，只将已发布的 Notion 文章加入站点地图。
    const articlePages: MetadataRoute.Sitemap = (articles as SitemapEntry[])
      .filter(({ id }) => !/^\d+$/.test(id))
      .map((article) => ({
        url: new URL(generateArticleUrl(article.title, article.id), baseUrl).href,
        lastModified: new Date(article.lastEditedTime || article.date),
        changeFrequency: 'monthly',
        priority: 0.8,
      }))

    const resourcePages: MetadataRoute.Sitemap = resources.map((resource: SitemapEntry) => ({
      url: new URL(generateResourceUrl(resource.title, resource.id), baseUrl).href,
      lastModified: new Date(resource.lastEditedTime || resource.date),
      changeFrequency: 'monthly',
      priority: 0.8,
    }))

    const categoryPages: MetadataRoute.Sitemap = categories.map((category: { name: string }) => ({
      url: `${baseUrl}/articles?category=${encodeURIComponent(category.name)}`,
      lastModified: generatedAt,
      changeFrequency: 'weekly',
      priority: 0.7,
    }))

    const seenUrls = new Set<string>()
    return [...staticPages, ...articlePages, ...resourcePages, ...categoryPages].filter(({ url }) => {
      if (seenUrls.has(url)) return false
      seenUrls.add(url)
      return true
    })
  } catch (error) {
    console.error('Error generating sitemap:', error)
    return staticPages
  }
}
