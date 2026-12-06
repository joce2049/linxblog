'use client'

import dynamic from 'next/dynamic'

export const ArticleLikeActions = dynamic(() => import('@/components/ArticleLikeActions'), { ssr: false })
export const ArticleHeaderStats = dynamic(() => import('@/components/ArticleHeaderStats'), { ssr: false })
export const ArticleStatsDisplay = dynamic(() => import('@/components/ArticleStatsDisplay'), { ssr: false })
export const ArticleStatsDisplayWithSkeleton = dynamic(() => import('@/components/ArticleStatsDisplay'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center gap-4 text-sm text-muted-foreground">
      <div className="h-4 w-12 bg-muted animate-pulse rounded" />
      <div className="h-4 w-12 bg-muted animate-pulse rounded" />
      <div className="h-4 w-12 bg-muted animate-pulse rounded" />
    </div>
  ),
})
