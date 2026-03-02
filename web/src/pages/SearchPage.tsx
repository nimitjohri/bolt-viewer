import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { SearchMode, CaseMode } from '../api'
import { searchVulnerabilities } from '../api'

export default function SearchPage() {
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<SearchMode>('exact')
  const [caseMode, setCaseMode] = useState<CaseMode>('insensitive')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['search', q, mode, caseMode, page],
    queryFn: () => searchVulnerabilities(q, mode, caseMode, page, 20),
    enabled: true,
  })

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    refetch()
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Search Vulnerabilities</h1>
      <form onSubmit={handleSearch} className="mb-6 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">Query</label>
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="CVE-2024-1234 or 2024"
            className="w-full rounded border border-slate-400 bg-slate-100 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as SearchMode)}
            className="rounded border border-slate-400 bg-slate-100 px-3 py-2 text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="exact">Exact</option>
            <option value="regex">Regex</option>
            <option value="word">Word</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-slate-500 dark:text-slate-400">Case</label>
          <select
            value={caseMode}
            onChange={(e) => setCaseMode(e.target.value as CaseMode)}
            className="rounded border border-slate-400 bg-slate-100 px-3 py-2 text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="insensitive">Insensitive</option>
            <option value="sensitive">Sensitive</option>
          </select>
        </div>
        <button
          type="submit"
          className="rounded bg-cyan-600 px-4 py-2 font-medium text-white hover:bg-cyan-500"
        >
          Search
        </button>
      </form>

      {error && (
        <div className="mb-4 rounded bg-red-100 px-4 py-2 text-red-800 dark:bg-red-900/50 dark:text-red-200">
          {(error as Error).message}
        </div>
      )}

      {isLoading && <div className="text-slate-500 dark:text-slate-400">Loading...</div>}

      {data && (
        <>
          <div className="mb-2 text-sm text-slate-500 dark:text-slate-400">
            {data.total} result{data.total !== 1 ? 's' : ''}
          </div>
          <div className="space-y-1">
            {data.ids.map((id) => (
              <button
                key={id}
                onClick={() => navigate(`/cve/${encodeURIComponent(id)}`)}
                className="block w-full rounded px-3 py-2 text-left text-cyan-600 hover:bg-slate-200 dark:text-cyan-400 dark:hover:bg-slate-800 dark:hover:text-cyan-300"
              >
                {id}
              </button>
            ))}
          </div>
          {data.total > data.limit && (
            <div className="mt-4 flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-slate-400 px-3 py-1 disabled:opacity-50 dark:border-slate-600"
              >
                Prev
              </button>
              <span className="py-1">
                Page {page} of {Math.ceil(data.total / data.limit)}
              </span>
              <button
                disabled={page >= Math.ceil(data.total / data.limit)}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-400 px-3 py-1 disabled:opacity-50 dark:border-slate-600"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
