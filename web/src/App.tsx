import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import SearchPage from './pages/SearchPage'
import CveDetailPage from './pages/CveDetailPage'
import BrowsePage from './pages/BrowsePage'
import WriteTools from './components/WriteTools'
import { getMode } from './api'
import { useTheme } from './ThemeContext'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000 },
  },
})

function Nav() {
  const { data } = useQuery({ queryKey: ['mode'], queryFn: getMode })
  const { theme, toggleTheme } = useTheme()
  return (
    <nav className="border-b border-slate-300 bg-slate-100 px-4 py-3 dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-lg font-semibold text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300">
            Bolt DB Viewer
          </Link>
          <Link to="/" className="text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">
            Search
          </Link>
          <Link to="/browse" className="text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">
            Browse
          </Link>
          {data?.mode === 'write' && (
            <Link to="/write" className="text-amber-600 hover:text-amber-500 dark:text-amber-400 dark:hover:text-amber-300">
              Write
            </Link>
          )}
        </div>
        <button
          onClick={toggleTheme}
          className="rounded p-2 text-slate-600 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2" />
              <path d="M12 20v2" />
              <path d="m4.93 4.93 1.41 1.41" />
              <path d="m17.66 17.66 1.41 1.41" />
              <path d="M2 12h2" />
              <path d="M20 12h2" />
              <path d="m6.34 17.66-1.41 1.41" />
              <path d="m19.07 4.93-1.41 1.41" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          )}
        </button>
      </div>
    </nav>
  )
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <Nav />
          <main className="mx-auto max-w-6xl px-4 py-6">
            <Routes>
              <Route path="/" element={<SearchPage />} />
              <Route path="/cve/:cveId" element={<CveDetailPage />} />
              <Route path="/browse/:bucket/*" element={<BrowsePage />} />
              <Route path="/browse" element={<BrowsePage />} />
              <Route path="/write" element={<WriteTools />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
