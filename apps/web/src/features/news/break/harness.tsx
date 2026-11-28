import { Navigate, useSearchParams } from 'react-router'
import { NewsPage } from '@/features/news/components/news-page.tsx'
import { cenarioDeDados } from '@/features/news/break/fixtures.ts'

export function NewsBreakHarness() {
  const [params] = useSearchParams()
  if (!cenarioDeDados(params.get('data'))) {
    return <Navigate to="/prototypes/noticias?data=pior" replace />
  }

  return (
    <div className="flex h-dvh flex-col bg-claridade">
      <header className="flex h-16 shrink-0 items-center border-b border-linha px-8">
        <p className="text-xl font-semibold tracking-tight">NEXO</p>
      </header>
      <main className="min-h-0 flex-1">
        <NewsPage />
      </main>
    </div>
  )
}
