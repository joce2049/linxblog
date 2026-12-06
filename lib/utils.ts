import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * 合并CSS类名
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * 生成URL友好的slug
 */
export function generateSlug(text: string): string {
  if (!text || typeof text !== 'string') {
    return ''
  }

  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5\s-]/g, '') // 移除特殊字符，保留中文、字母、数字、空格、连字符
    .replace(/\s+/g, '-') // 将空格替换为连字符
    .replace(/[\s_-]+/g, '-') // 将空格、下划线、连字符替换为单个连字符
    .replace(/^-+|-+$/g, '') // 移除开头和结尾的连字符
    .substring(0, 100) // 限制长度，避免URL过长
}

type ContentSlugPrefix = 'article' | 'resource'

function getContentSlug(title: string, id: string, prefix: ContentSlugPrefix): string {
  if (!id) return 'unknown'

  const slug = generateSlug(title)

  if (slug.length < 3) return id
  return /^\d+$/.test(slug) ? `${prefix}-${slug}` : slug
}

/**
 * 根据文章标题和ID生成文章URL
 */
export function generateArticleUrl(title: string, id: string): string {
  return `/articles/${getContentSlug(title, id, 'article')}`
}

/**
 * 根据学习资源标题和ID生成资源URL
 */
export function generateResourceUrl(title: string, id: string): string {
  return `/resources/${getContentSlug(title, id, 'resource')}`
}

/**
 * 兼容已解码和仍带百分号编码的路径参数，以及 UUID 和旧标题链接。
 */
export function findContentBySlug<T extends { id: string; title: string }>(
  entries: readonly T[],
  slug: string,
  prefix: ContentSlugPrefix,
): T | undefined {
  let decodedSlug = slug
  // 路由转发可能保留多一层编码，最多解码两次。
  for (let depth = 0; depth < 2 && decodedSlug.includes('%'); depth++) {
    const literalTitleMatch = entries.find(({ title }) => title === decodedSlug)
    if (literalTitleMatch) return literalTitleMatch

    try {
      decodedSlug = decodeURIComponent(decodedSlug)
    } catch {
      // 已解码的旧标题也可能包含字面百分号。
      break
    }
  }

  if (/^([a-f0-9]{32}|[a-f0-9-]{36})$/i.test(decodedSlug)) {
    const compactSlug = decodedSlug.replace(/-/g, '').toLowerCase()
    const idMatch = entries.find(({ id }) => id.replace(/-/g, '').toLowerCase() === compactSlug)
    if (idMatch) return idMatch
  }

  const generatedMatch = entries.find(({ id, title }) => getContentSlug(title, id, prefix) === decodedSlug)
  if (generatedMatch) return generatedMatch

  const exactTitleMatch = entries.find(({ title }) => title === decodedSlug)
  if (exactTitleMatch) return exactTitleMatch

  const normalizeTitle = (value: string) => value.replace(/[^a-z0-9\u4e00-\u9fa5]/gi, '').toLowerCase()
  const cleanSlug = normalizeTitle(decodedSlug)
  return entries.find(({ title }) => normalizeTitle(title) === cleanSlug)
}

/**
 * 从slug中提取文章ID
 * @param slug - URL slug
 * @param articles - 文章数组（可选，用于备用查找）
 * @returns 文章ID或null
 */
export function extractArticleIdFromSlug(slug: string, articles: any[] = []): string | null {
  if (!slug) return null
  
  try {
    // 1. 首先尝试URL解码
    const decodedSlug = decodeURIComponent(slug)
    console.log(`[extractArticleIdFromSlug] 原始slug: ${slug}`)
    console.log(`[extractArticleIdFromSlug] 解码后slug: ${decodedSlug}`)
    
    // 2. 尝试直接匹配文章ID（32位字符）
    const directIdMatch = decodedSlug.match(/[a-f0-9]{32}/i)
    if (directIdMatch) {
      console.log(`[extractArticleIdFromSlug] 直接ID匹配: ${directIdMatch[0]}`)
      return directIdMatch[0]
    }
    
    // 3. 尝试从slug中提取ID（处理带前缀的情况）
    const idPatterns = [
      /[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i, // 标准UUID格式
      /[a-f0-9]{8}[a-f0-9]{4}[a-f0-9]{4}[a-f0-9]{4}[a-f0-9]{12}/i,    // 无连字符UUID
      /[a-f0-9]{24,32}/i,                                                // 24-32位十六进制
    ]
    
    for (const pattern of idPatterns) {
      const match = decodedSlug.match(pattern)
      if (match) {
        console.log(`[extractArticleIdFromSlug] 模式匹配ID: ${match[0]}`)
        return match[0]
      }
    }
    
    // 4. 如果有文章数组，尝试通过标题模糊匹配
    if (articles && articles.length > 0) {
      console.log(`[extractArticleIdFromSlug] 尝试标题模糊匹配，文章数量: ${articles.length}`)
      
      // 清理slug，移除特殊字符和数字前缀
      const cleanSlug = decodedSlug
        .replace(/^\d+-/, '') // 移除开头的数字和连字符
        .replace(/[^\w\u4e00-\u9fa5]/g, '') // 只保留字母、数字、中文
        .toLowerCase()
      
      console.log(`[extractArticleIdFromSlug] 清理后slug: ${cleanSlug}`)
      
      // 尝试精确匹配
      let bestMatch = null
      let bestScore = 0
      
      for (const article of articles) {
        if (!article.title) continue
        
        const cleanTitle = article.title
          .replace(/[^\w\u4e00-\u9fa5]/g, '')
          .toLowerCase()
        
        // 计算相似度分数
        let score = 0
        
        // 完全包含
        if (cleanTitle.includes(cleanSlug) || cleanSlug.includes(cleanTitle)) {
          score += 100
        }
        
        // 部分匹配
        const commonChars = [...new Set(cleanSlug)].filter(char => 
          cleanTitle.includes(char)
        ).length
        score += commonChars * 2
        
        // 长度相似度
        const lengthDiff = Math.abs(cleanTitle.length - cleanSlug.length)
        score += Math.max(0, 50 - lengthDiff)
        
        if (score > bestScore) {
          bestScore = score
          bestMatch = article
        }
      }
      
      if (bestMatch && bestScore > 30) {
        console.log(`[extractArticleIdFromSlug] 标题匹配成功: ${bestMatch.title} (分数: ${bestScore})`)
        return bestMatch.id
      }
    }
    
    // 5. 尝试从URL中提取数字ID
    const numericMatch = decodedSlug.match(/(\d+)/)
    if (numericMatch) {
      console.log(`[extractArticleIdFromSlug] 数字ID匹配: ${numericMatch[1]}`)
      // 这里可以返回数字ID，但需要确保数据库中有对应的文章
    }
    
    console.log(`[extractArticleIdFromSlug] 无法提取文章ID`)
    return null
    
  } catch (error) {
    console.error(`[extractArticleIdFromSlug] 错误:`, error)
    return null
  }
}

/**
 * 格式化日期
 */
export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  if (isNaN(dateObj.getTime())) {
    return '未知日期'
  }

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options
  }

  return new Intl.DateTimeFormat('zh-CN', defaultOptions).format(dateObj)
}

/**
 * 格式化相对时间
 */
export function formatRelativeTime(date: string | Date): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000)

  if (diffInSeconds < 60) {
    return '刚刚'
  } else if (diffInSeconds < 3600) {
    return `${Math.floor(diffInSeconds / 60)}分钟前`
  } else if (diffInSeconds < 86400) {
    return `${Math.floor(diffInSeconds / 3600)}小时前`
  } else if (diffInSeconds < 2592000) {
    return `${Math.floor(diffInSeconds / 86400)}天前`
  } else if (diffInSeconds < 31536000) {
    return `${Math.floor(diffInSeconds / 2592000)}个月前`
  } else {
    return `${Math.floor(diffInSeconds / 31536000)}年前`
  }
}

/**
 * 格式化数字（添加千分位分隔符）
 */
export function formatNumber(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * 截断文本
 */
export function truncateText(text: string, maxLength: number, suffix: string = '...'): string {
  if (!text || text.length <= maxLength) {
    return text
  }
  return text.substring(0, maxLength) + suffix
}

/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout
  return (...args: Parameters<T>) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => inThrottle = false, limit)
    }
  }
}

/**
 * 生成随机ID
 */
export function generateId(length: number = 8): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

/**
 * 检查是否为移动设备
 */
export function isMobile(): boolean {
  if (typeof window === 'undefined') return false
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
}

/**
 * 检查是否为触摸设备
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0
}

/**
 * 复制文本到剪贴板
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    } else {
      // 降级方案
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      const result = document.execCommand('copy')
      textArea.remove()
      return result
    }
  } catch (error) {
    console.error('复制失败:', error)
    return false
  }
}

/**
 * 获取URL参数
 */
export function getUrlParam(name: string): string | null {
  if (typeof window === 'undefined') return null
  const urlParams = new URLSearchParams(window.location.search)
  return urlParams.get(name)
}

export function firstSearchParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * 设置URL参数
 */
export function setUrlParam(name: string, value: string): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  url.searchParams.set(name, value)
  window.history.replaceState({}, '', url.toString())
}

/**
 * 移除URL参数
 */
export function removeUrlParam(name: string): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  url.searchParams.delete(name)
  window.history.replaceState({}, '', url.toString())
}
