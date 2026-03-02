import { useParams, useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getVulnerability, getOccurrences } from '../api'

export default function CveDetailPage() {
  const { cveId } = useParams<{ cveId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const osFilter = searchParams.getAll('os')

  const { data: vuln, isLoading: vulnLoading, error: vulnError } = useQuery({
    queryKey: ['vuln', cveId],
    queryFn: () => getVulnerability(cveId!),
    enabled: !!cveId,
  })

  const { data: occData, isLoading: occLoading } = useQuery({
    queryKey: ['occurrences', cveId, osFilter],
    queryFn: () => getOccurrences(cveId!, osFilter.length ? osFilter : undefined),
    enabled: !!cveId,
  })

  const toggleOs = (os: string) => {
    const next = osFilter.includes(os) ? osFilter.filter((o) => o !== os) : [...osFilter, os]
    setSearchParams(next.length ? { os: next } : {})
  }

  const uniquePlatforms = [...new Set((occData?.occurrences ?? []).map((o) => o.platform))].sort()

  if (!cveId) return <div>Missing CVE ID</div>
  if (vulnError) return <div className="text-red-600 dark:text-red-400">{(vulnError as Error).message}</div>

  return (
    <div>
      <Link to="/" className="mb-4 inline-block text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300">← Back to search</Link>
      <h1 className="mb-4 text-2xl font-bold">{cveId}</h1>

      {vulnLoading && <div className="text-slate-500 dark:text-slate-400">Loading vulnerability...</div>}
      {vuln && (
        <div className="mb-6 rounded-lg border border-slate-300 bg-slate-100 p-4 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="mb-2">
            <span className="text-slate-500 dark:text-slate-400">Severity:</span>{' '}
            <span className={vuln.Severity === 'CRITICAL' ? 'font-medium text-red-600 dark:text-red-400' : vuln.Severity === 'HIGH' ? 'font-medium text-orange-600 dark:text-orange-400' : vuln.Severity === 'MEDIUM' ? 'font-medium text-yellow-600 dark:text-yellow-400' : 'font-medium text-slate-500 dark:text-slate-400'}>
              {vuln.Severity}
            </span>
          </div>
          {vuln.Description && (
            <p className="mb-2 text-slate-700 dark:text-slate-300">{vuln.Description}</p>
          )}
          {vuln.References && vuln.References.length > 0 && (
            <div className="mt-2">
              <span className="text-slate-500 dark:text-slate-400">References:</span>
              <ul className="list-inside list-disc text-cyan-600 dark:text-cyan-400">
                {vuln.References.slice(0, 5).map((ref, i) => (
                  <li key={i}>
                    <a href={ref} target="_blank" rel="noreferrer" className="hover:underline">{ref}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <h2 className="mb-2 text-lg font-semibold">Occurrences (OS / Package)</h2>
      {uniquePlatforms.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <span className="text-slate-500 dark:text-slate-400">Filter by OS:</span>
          {uniquePlatforms.map((p) => (
            <button
              key={p}
              onClick={() => toggleOs(p)}
              className={`rounded px-2 py-1 text-sm ${
                osFilter.includes(p) ? 'bg-cyan-600 text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {occLoading && <div className="text-slate-500 dark:text-slate-400">Loading occurrences...</div>}
      {occData && (
        <div className="overflow-x-auto rounded border border-slate-300 dark:border-slate-700">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                <th className="px-4 py-2 font-medium">Platform</th>
                <th className="px-4 py-2 font-medium">Package</th>
                <th className="px-4 py-2 font-medium">Advisory</th>
              </tr>
            </thead>
            <tbody>
              {occData.occurrences.map((o, i) => (
                <tr key={i} className="border-b border-slate-200 hover:bg-slate-100 dark:border-slate-700/50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-2 font-mono text-cyan-600 dark:text-cyan-400">{o.platform}</td>
                  <td className="px-4 py-2 font-mono">{o.package}</td>
                  <td className="px-4 py-2">
                    <pre className="max-h-32 overflow-auto text-xs text-slate-500 dark:text-slate-400">
                      {JSON.stringify(o.advisory, null, 2)}
                    </pre>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
