import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listBuckets,
  listContents,
  getKeyValue,
  putKeyValue,
  createBucket,
  deleteKey,
  deleteBucket,
  deleteNestedBucket,
  getMode,
} from '../api'
import { AdvisoryCell } from '../components/AdvisoryCell'

function HomeIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  )
}

function FileIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  )
}

export default function BrowsePage() {
  const { bucket, '*': rest } = useParams<{ bucket?: string; '*': string }>()
  const path = rest?.split('/').filter(Boolean) ?? []
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [bucketSearch, setBucketSearch] = useState('')
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [addBucketOpen, setAddBucketOpen] = useState(false)
  const [addPairOpen, setAddPairOpen] = useState(false)
  const [newBucketName, setNewBucketName] = useState('')
  const [newCveKey, setNewCveKey] = useState('')
  const [newCveValue, setNewCveValue] = useState('{}')
  const [addError, setAddError] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [entriesPage, setEntriesPage] = useState(1)
  const [keyViewModal, setKeyViewModal] = useState<{ bucket: string; path: string; key: string } | null>(null)
  const [cveDetailModal, setCveDetailModal] = useState<{ key: string; value: Record<string, unknown> } | null>(null)
  const queryClient = useQueryClient()

  const { data: modeData } = useQuery({ queryKey: ['mode'], queryFn: getMode })
  const writeMode = modeData?.mode === 'write'

  const { data: bucketsData, isLoading: bucketsLoading } = useQuery({
    queryKey: ['buckets'],
    queryFn: listBuckets,
  })

  const bucketName = bucket ?? path[0]
  const currentPath = path.length ? path.join('/') : ''

  const { data: contentsData } = useQuery({
    queryKey: ['contents', bucketName, currentPath, search, entriesPage],
    queryFn: () => listContents(bucketName!, currentPath || undefined, search, entriesPage, 50),
    enabled: !!bucketName,
  })

  const { data: keyValueData } = useQuery({
    queryKey: ['keyValue', keyViewModal?.bucket, keyViewModal?.path, keyViewModal?.key],
    queryFn: () => getKeyValue(keyViewModal!.bucket, keyViewModal!.key, keyViewModal!.path || undefined),
    enabled: !!keyViewModal,
  })

  useEffect(() => {
    setEntriesPage(1)
  }, [search, currentPath])

  const buckets = bucketsData?.buckets ?? []
  const filteredBuckets = bucketSearch
    ? buckets.filter((b) => b.toLowerCase().includes(bucketSearch.toLowerCase()))
    : buckets
  const subBuckets = contentsData?.subBuckets ?? []
  const entries = contentsData?.entries ?? []
  const totalEntries = contentsData?.totalEntries ?? 0
  const entriesPageNum = contentsData?.page ?? 1
  const entriesLimit = contentsData?.limit ?? 50

  const breadcrumbs: { label: string; path: string; isLast: boolean }[] = [
    { label: 'Home', path: '/browse', isLast: !bucketName },
    ...(bucketName
      ? [
          { label: bucketName, path: `/browse/${encodeURIComponent(bucketName)}`, isLast: path.length === 0 },
          ...path.map((seg, i) => ({
            label: seg,
            path: `/browse/${encodeURIComponent(bucketName)}/${path.slice(0, i + 1).map(encodeURIComponent).join('/')}`,
            isLast: i === path.length - 1,
          })),
        ]
      : []),
  ]

  const invalidateContents = () => {
    queryClient.invalidateQueries({ queryKey: ['contents', bucketName, currentPath, search, entriesPage] })
  }

  const handleAddBucket = async (e: React.FormEvent) => {
    e.preventDefault()
    setAddError('')
    if (!writeMode) return
    try {
      if (bucketName) {
        await createBucket(newBucketName, bucketName, currentPath)
        invalidateContents()
        navigate(`/browse/${encodeURIComponent(bucketName)}/${currentPath ? `${currentPath}/` : ''}${encodeURIComponent(newBucketName)}`)
      } else {
        await createBucket(newBucketName)
        queryClient.invalidateQueries({ queryKey: ['buckets'] })
        navigate(`/browse/${encodeURIComponent(newBucketName)}`)
      }
      setAddBucketOpen(false)
      setNewBucketName('')
    } catch (err) {
      setAddError((err as Error).message)
    }
  }

  const handleAddPair = async (e: React.FormEvent) => {
    e.preventDefault()
    setAddError('')
    if (!writeMode || !bucketName) return
    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(newCveValue) as Record<string, unknown>
    } catch {
      setAddError('Invalid JSON in value')
      return
    }
    try {
      await putKeyValue(bucketName, newCveKey, parsed, currentPath)
      invalidateContents()
      setAddPairOpen(false)
      setNewCveKey('')
      setNewCveValue('{}')
      setAddMenuOpen(false)
    } catch (err) {
      setAddError((err as Error).message)
    }
  }

  const handleEditAdvisory = async (cveKey: string, newValue: Record<string, unknown>) => {
    if (!writeMode || !bucketName) return
    try {
      await putKeyValue(bucketName, cveKey, newValue, currentPath)
      invalidateContents()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteCve = async (cveKey: string) => {
    if (!writeMode || !bucketName) return
    try {
      await deleteKey(bucketName, cveKey, currentPath)
      invalidateContents()
      setDeleteConfirm(null)
    } catch (err) {
      setAddError((err as Error).message)
    }
  }

  const handleDeleteSubBucket = async (name: string) => {
    if (!writeMode || !bucketName) return
    const pathToDelete = currentPath ? `${currentPath}/${name}` : name
    try {
      await deleteNestedBucket(bucketName, pathToDelete)
      invalidateContents()
      setDeleteConfirm(null)
      if (path[path.length - 1] === name) {
        navigate(`/browse/${encodeURIComponent(bucketName)}${path.length > 1 ? `/${path.slice(0, -1).map(encodeURIComponent).join('/')}` : ''}`)
      }
    } catch (err) {
      setAddError((err as Error).message)
    }
  }

  const handleDeleteBucket = async (name: string) => {
    if (!writeMode) return
    try {
      await deleteBucket(name)
      queryClient.invalidateQueries({ queryKey: ['buckets'] })
      setDeleteConfirm(null)
      if (bucketName === name) navigate('/browse')
    } catch (err) {
      setAddError((err as Error).message)
    }
  }

  if (bucketsLoading) return <div className="text-slate-500 dark:text-slate-400">Loading...</div>

  return (
    <div>
      {/* Breadcrumbs - Home / Bucket / Segment1 / ... / Current */}
      <nav className="mb-4 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
        {breadcrumbs.map((b, i) => (
          <span key={i} className="flex items-center gap-2">
            {i === 0 ? (
              <Link to={b.path} className="flex items-center gap-1.5 text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300">
                <HomeIcon />
                {b.label}
              </Link>
            ) : b.isLast ? (
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <FolderIcon />
                {b.label}
              </span>
            ) : (
              <Link to={b.path} className="flex items-center gap-1.5 text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300">
                <FolderIcon />
                {b.label}
              </Link>
            )}
            {i < breadcrumbs.length - 1 && <span>/</span>}
          </span>
        ))}
      </nav>

      {/* Contents panel */}
      <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-100 dark:bg-slate-800/30 shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-300 dark:border-slate-700 px-4 py-3">
          <h2 className="text-lg font-semibold">Contents</h2>
          <div className="flex items-center gap-2">
            {writeMode && (
              <div className="relative">
                <button
                  onClick={() => setAddMenuOpen(!addMenuOpen)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-600 text-white hover:bg-cyan-500"
                  title="Add"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" x2="12" y1="5" y2="19" />
                    <line x1="5" x2="19" y1="12" y2="12" />
                  </svg>
                </button>
                {addMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setAddMenuOpen(false)} />
                    <div className="absolute right-0 top-full z-20 mt-1 flex flex-col rounded border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 py-1 shadow-xl">
                      <button
                        onClick={() => {
                          setAddBucketOpen(true)
                          setAddPairOpen(false)
                          setAddMenuOpen(false)
                        }}
                        className="flex items-center gap-2 px-4 py-2 text-left text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <FolderIcon />
                        {bucketName ? 'Add Package' : 'Add Bucket'}
                      </button>
                      {bucketName && (
                        <button
                          onClick={() => {
                            setAddPairOpen(true)
                            setAddBucketOpen(false)
                            setAddMenuOpen(false)
                          }}
                          className="flex items-center gap-2 px-4 py-2 text-left text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          <FileIcon />
                          Add Pair
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
            <input
              type="text"
              placeholder="Search here..."
              value={!bucketName ? bucketSearch : search}
              onChange={(e) => (!bucketName ? setBucketSearch(e.target.value) : setSearch(e.target.value))}
              className="rounded border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="p-4">
          {addError && <p className="mb-3 text-sm text-red-600 dark:text-red-400">{addError}</p>}

          {/* Root: list buckets */}
          {!bucketName && (
            <div className="space-y-1">
              {filteredBuckets.map((b) => (
                <div
                  key={b}
                  className="flex items-center justify-between rounded px-3 py-2 hover:bg-slate-200 dark:hover:bg-slate-200 dark:hover:bg-slate-700/50"
                >
                  <Link
                    to={`/browse/${encodeURIComponent(b)}`}
                    className="flex flex-1 items-center gap-3 text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300"
                  >
                    <FolderIcon />
                    <span className="font-mono">{b}</span>
                  </Link>
                  {writeMode && (
                    <button
                      onClick={() => setDeleteConfirm(deleteConfirm === b ? null : `bucket:${b}`)}
                      className="rounded p-1.5 text-red-600 dark:text-red-400 hover:bg-slate-300 dark:hover:bg-slate-600 hover:text-red-300"
                      title="Delete bucket"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        <line x1="10" x2="10" y1="11" y2="17" />
                        <line x1="14" x2="14" y1="11" y2="17" />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Bucket: unified sub-buckets + entries */}
          {bucketName && (
            <>
              {subBuckets.length > 0 && (
                <div className="space-y-1">
                  {subBuckets.map((name) => {
                    const nextSegments = currentPath ? [...currentPath.split('/'), name] : [name]
                    const nextUrl = `/browse/${encodeURIComponent(bucketName)}/${nextSegments.map(encodeURIComponent).join('/')}`
                    return (
                      <div
                        key={name}
                        className="flex items-center justify-between rounded px-3 py-2 hover:bg-slate-200 dark:hover:bg-slate-200 dark:hover:bg-slate-700/50"
                      >
                        <Link
                          to={nextUrl}
                          className="flex flex-1 items-center gap-3 text-cyan-600 hover:text-cyan-500 dark:text-cyan-400 dark:hover:text-cyan-300"
                        >
                          <FolderIcon />
                          <span className="font-mono">{name}</span>
                        </Link>
                        {writeMode && (
                          <button
                            onClick={() => setDeleteConfirm(deleteConfirm === `pkg:${name}` ? null : `pkg:${name}`)}
                            className="rounded p-1.5 text-red-600 dark:text-red-400 hover:bg-slate-300 dark:hover:bg-slate-600 hover:text-red-300"
                            title="Delete"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M3 6h18" />
                              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                              <line x1="10" x2="10" y1="11" y2="17" />
                              <line x1="14" x2="14" y1="11" y2="17" />
                            </svg>
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
              {entries.length > 0 && (
                <div className={subBuckets.length > 0 ? 'mt-4' : ''}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-300 dark:border-slate-700">
                          <th className="px-4 py-2 font-medium">Key</th>
                          <th className="px-4 py-2 font-medium">Value</th>
                          {writeMode && <th className="w-24 px-2 py-2" />}
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((e, i) => (
                          <tr key={i} className="border-b border-slate-300 dark:border-slate-700/50 hover:bg-slate-100 dark:bg-slate-800/50">
                            <td className="px-4 py-2">
                              <div className="flex items-center gap-2">
                                <FileIcon />
                                {bucketName === 'vulnerability' || /^CVE-\d{4}-|^RHSA-|^GHSA-|^AQUA-/i.test(e.key) ? (
                                  <button
                                    onClick={() => setCveDetailModal({ key: e.key, value: e.value })}
                                    className="font-mono text-left text-cyan-600 dark:text-cyan-400 hover:underline"
                                  >
                                    {e.key}
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setKeyViewModal({ bucket: bucketName, path: currentPath, key: e.key })}
                                    className="font-mono text-left text-cyan-600 dark:text-cyan-400 hover:underline"
                                  >
                                    {e.key}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2">
                              <AdvisoryCell
                                value={e.value}
                                readOnly={!writeMode}
                                onEdit={writeMode ? (v) => handleEditAdvisory(e.key, v) : undefined}
                                onDelete={writeMode ? () => setDeleteConfirm(deleteConfirm === `cve:${e.key}` ? null : `cve:${e.key}`) : undefined}
                              />
                            </td>
                            {writeMode && <td className="px-2 py-2" />}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {totalEntries > entriesLimit && (
                    <div className="mt-4 flex items-center justify-between border-t border-slate-300 dark:border-slate-700 pt-3">
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        {entriesLimit * (entriesPageNum - 1) + 1}–{Math.min(entriesLimit * entriesPageNum, totalEntries)} of {totalEntries}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEntriesPage((p) => Math.max(1, p - 1))}
                          disabled={entriesPageNum <= 1}
                          className="rounded border border-slate-400 dark:border-slate-600 px-3 py-1 text-sm disabled:opacity-50 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => setEntriesPage((p) => p + 1)}
                          disabled={entriesPageNum * entriesLimit >= totalEntries}
                          className="rounded border border-slate-400 dark:border-slate-600 px-3 py-1 text-sm disabled:opacity-50 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {subBuckets.length === 0 && entries.length === 0 && (
                <p className="text-slate-500">Empty</p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Bucket modal */}
      {addBucketOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={() => setAddBucketOpen(false)}>
          <div className="w-full max-w-md rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-lg font-semibold">{bucketName ? 'Add Package' : 'Add Bucket'}</h3>
            <form onSubmit={handleAddBucket}>
              <label className="mb-2 block text-sm text-slate-500 dark:text-slate-400">Name</label>
              <input
                type="text"
                value={newBucketName}
                onChange={(e) => setNewBucketName(e.target.value)}
                placeholder="Bucket name"
                required
                className="mb-4 w-full rounded border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100"
              />
              {addError && <p className="mb-2 text-red-600 dark:text-red-400">{addError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAddBucketOpen(false)} className="rounded border border-slate-400 dark:border-slate-600 px-4 py-2 hover:bg-slate-200 dark:hover:bg-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded bg-cyan-600 px-4 py-2 hover:bg-cyan-500">
                  Add Bucket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Pair modal */}
      {addPairOpen && bucketName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={() => setAddPairOpen(false)}>
          <div className="w-full max-w-lg rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-lg font-semibold">Add Pair</h3>
            <form onSubmit={handleAddPair}>
              <div className="mb-4">
                <label className="mb-2 block text-sm text-slate-500 dark:text-slate-400">Key</label>
                <input
                  type="text"
                  value={newCveKey}
                  onChange={(e) => setNewCveKey(e.target.value)}
                  placeholder="CVE-2024-1234"
                  required
                  className="w-full rounded border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-900 px-3 py-2 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="mb-4">
                <label className="mb-2 block text-sm text-slate-500 dark:text-slate-400">Value</label>
                <textarea
                  value={newCveValue}
                  onChange={(e) => setNewCveValue(e.target.value)}
                  placeholder='{"FixedVersion": "1.0.0", "Custom": {}}'
                  rows={8}
                  className="w-full rounded border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-900 px-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              {addError && <p className="mb-2 text-red-600 dark:text-red-400">{addError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAddPairOpen(false)} className="rounded border border-slate-400 dark:border-slate-600 px-4 py-2 hover:bg-slate-200 dark:hover:bg-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded bg-cyan-600 px-4 py-2 hover:bg-cyan-500">
                  Add Pair
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={() => setDeleteConfirm(null)}>
          <div className="w-full max-w-md rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-2 text-lg font-semibold text-red-600 dark:text-red-400">Delete?</h3>
            <p className="mb-4 text-slate-700 dark:text-slate-300">
              {deleteConfirm.startsWith('bucket:') && `Delete bucket "${deleteConfirm.replace('bucket:', '')}"? This only works if the bucket is empty.`}
              {deleteConfirm.startsWith('pkg:') && `Delete package "${deleteConfirm.replace('pkg:', '')}" and all its CVEs?`}
              {deleteConfirm.startsWith('cve:') && `Delete CVE "${deleteConfirm.replace('cve:', '')}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteConfirm(null)} className="rounded border border-slate-400 dark:border-slate-600 px-4 py-2 hover:bg-slate-200 dark:hover:bg-slate-700">
                Cancel
              </button>
              <button
                onClick={() => {
                  if (deleteConfirm.startsWith('bucket:')) handleDeleteBucket(deleteConfirm.replace('bucket:', ''))
                  else if (deleteConfirm.startsWith('pkg:')) handleDeleteSubBucket(deleteConfirm.replace('pkg:', ''))
                  else if (deleteConfirm.startsWith('cve:')) handleDeleteCve(deleteConfirm.replace('cve:', ''))
                }}
                className="rounded bg-red-600 px-4 py-2 hover:bg-red-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CVE detail popup (vulnerability bucket) */}
      {cveDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={() => setCveDetailModal(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-300 dark:border-slate-700 px-4 py-3">
              <h3 className="font-mono text-lg font-semibold">{cveDetailModal.key}</h3>
              <div className="flex items-center gap-2">
                <Link
                  to={`/cve/${encodeURIComponent(cveDetailModal.key)}`}
                  className="rounded border border-cyan-600 px-3 py-1.5 text-sm text-cyan-600 dark:text-cyan-400 hover:bg-cyan-600/20"
                >
                  View full page
                </Link>
                <button onClick={() => setCveDetailModal(null)} className="rounded p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-800 dark:text-slate-200">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" x2="6" y1="6" y2="18" />
                    <line x1="6" x2="18" y1="6" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="max-h-[70vh] overflow-auto p-4 space-y-4">
              {cveDetailModal.value.Severity != null && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Severity: </span>
                  <span
                    className={
                      String(cveDetailModal.value.Severity) === 'CRITICAL'
                        ? 'font-medium text-red-600 dark:text-red-400'
                        : String(cveDetailModal.value.Severity) === 'HIGH'
                          ? 'font-medium text-orange-400'
                          : String(cveDetailModal.value.Severity) === 'MEDIUM'
                            ? 'font-medium text-yellow-400'
                            : 'font-medium text-slate-500 dark:text-slate-400'
                    }
                  >
                    {String(cveDetailModal.value.Severity)}
                  </span>
                </div>
              )}
              {cveDetailModal.value.Description != null && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Description:</span>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">{String(cveDetailModal.value.Description)}</p>
                </div>
              )}
              {Array.isArray(cveDetailModal.value.References) && cveDetailModal.value.References.length > 0 && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">References:</span>
                  <ul className="mt-1 list-inside list-disc text-cyan-600 dark:text-cyan-400">
                    {(cveDetailModal.value.References as string[]).slice(0, 8).map((ref, i) => (
                      <li key={i}>
                        <a href={ref} target="_blank" rel="noreferrer" className="hover:underline">
                          {ref}
                        </a>
                      </li>
                    ))}
                    {(cveDetailModal.value.References as string[]).length > 8 && (
                      <li className="text-slate-500">... and {(cveDetailModal.value.References as string[]).length - 8} more</li>
                    )}
                  </ul>
                </div>
              )}
              <details className="mt-2">
                <summary className="cursor-pointer text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-300">Raw JSON</summary>
                <pre className="mt-2 max-h-48 overflow-auto rounded bg-slate-200 dark:bg-slate-900 p-3 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {JSON.stringify(cveDetailModal.value, null, 2)}
                </pre>
              </details>
            </div>
          </div>
        </div>
      )}

      {/* Key value modal (flat buckets other than vulnerability) */}
      {keyViewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={() => setKeyViewModal(null)}>
          <div className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-300 dark:border-slate-700 px-4 py-3">
              <h3 className="font-mono text-lg font-semibold">{keyViewModal.key}</h3>
              <button onClick={() => setKeyViewModal(null)} className="rounded p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-800 dark:text-slate-200">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" x2="6" y1="6" y2="18" />
                  <line x1="6" x2="18" y1="6" y2="18" />
                </svg>
              </button>
            </div>
            <div className="max-h-[60vh] overflow-auto p-4">
              <pre className="whitespace-pre-wrap break-words font-mono text-sm text-slate-800 dark:text-slate-200">
                {keyValueData != null ? JSON.stringify(keyValueData, null, 2) : 'Loading...'}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
