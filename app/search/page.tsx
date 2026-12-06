import { firstSearchParam } from '@/lib/utils'
import SearchClient from './SearchClient'

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const query = await searchParams

  return (
    <SearchClient
      initialQuery={firstSearchParam(query.q) || ''}
      initialCategory={firstSearchParam(query.category) || ''}
      initialTag={firstSearchParam(query.tag) || ''}
      initialSort={firstSearchParam(query.sort) || 'relevance'}
    />
  )
}
