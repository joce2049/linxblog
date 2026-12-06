import { siteConfig } from '@/config/site'

interface ArticleData {
  title: string
  description?: string
  image?: string
  author?: string
  publishedTime: string
  modifiedTime?: string
  url: string
  category?: string
  tags?: string[]
  keywords?: string
}

type StructuredDataProps =
  | { type: 'article'; data: ArticleData }
  | { type: 'website'; data: { name?: string; description?: string; url?: string } }
  | { type: 'breadcrumb'; data: { items: { name: string; url: string }[] } }
  | { type: 'organization'; data?: unknown }

/**
 * 直接输出 schema.org JSON-LD script 节点。
 * 同时支持 server / client 渲染（无 hooks / 无 browser API）。
 * 多个实例并存时各自渲染独立 <script>，不会互相覆盖。
 */
export default function StructuredData({ type, data }: StructuredDataProps) {
  let jsonLd: Record<string, unknown> = {}

  switch (type) {
    case 'website':
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: data.name || siteConfig.name,
        description: data.description || siteConfig.description,
        url: data.url || siteConfig.url,
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${siteConfig.url}/search?q={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      }
      break

    case 'article':
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: data.title,
        description: data.description,
        image: new URL(data.image || siteConfig.seo.metadata.ogImage.url, siteConfig.url).href,
        author: {
          '@type': 'Person',
          name: data.author || siteConfig.seo.metadata.author,
        },
        publisher: {
          '@type': 'Organization',
          name: siteConfig.brand.name,
          logo: {
            '@type': 'ImageObject',
            url: new URL(siteConfig.brand.logo, siteConfig.url).href,
          },
        },
        datePublished: data.publishedTime,
        dateModified: data.modifiedTime || data.publishedTime,
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': new URL(data.url, siteConfig.url).href,
        },
        articleSection: data.category,
        keywords: data.tags?.join(', ') || data.keywords,
      }
      break

    case 'breadcrumb':
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: data.items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.name,
          item: item.url,
        })),
      }
      break

    case 'organization':
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: siteConfig.brand.name,
        url: siteConfig.url,
        logo: new URL(siteConfig.brand.logo, siteConfig.url).href,
        description: siteConfig.description,
        sameAs: ['https://github.com/linx', 'https://twitter.com/linx'],
      }
      break
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
    />
  )
}
