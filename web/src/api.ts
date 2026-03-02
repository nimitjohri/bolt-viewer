const API_BASE = '/api'

export type SearchMode = 'regex' | 'exact' | 'word'
export type CaseMode = 'sensitive' | 'insensitive'

export interface SearchResult {
  ids: string[]
  total: number
  page: number
  limit: number
}

export interface Vulnerability {
  VulnerabilityID: string
  Description: string
  Severity: string
  Title?: string
  PublishedDate?: string
  LastModifiedDate?: string
  References?: string[]
  CweIDs?: string[]
  CVSS?: Record<string, unknown>
  VendorSeverity?: Record<string, string>
  Custom?: unknown
}

export interface Occurrence {
  platform: string
  package: string
  advisory: Record<string, unknown>
}

export interface OccurrencesResult {
  occurrences: Occurrence[]
}

export interface ModeResult {
  mode: 'read' | 'write'
}

export async function getMode(): Promise<ModeResult> {
  const r = await fetch(`${API_BASE}/mode`)
  if (!r.ok) throw new Error('Failed to get mode')
  return r.json()
}

export async function searchVulnerabilities(
  q: string,
  mode: SearchMode = 'exact',
  caseMode: CaseMode = 'insensitive',
  page = 1,
  limit = 20
): Promise<SearchResult> {
  const params = new URLSearchParams({ q, mode, case: caseMode, page: String(page), limit: String(limit) })
  const r = await fetch(`${API_BASE}/search/vulnerabilities?${params}`)
  if (!r.ok) throw new Error('Search failed')
  return r.json()
}

export async function getVulnerability(cveId: string): Promise<Vulnerability | null> {
  const r = await fetch(`${API_BASE}/vulnerabilities/${encodeURIComponent(cveId)}`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error('Failed to get vulnerability')
  return r.json()
}

export async function getOccurrences(cveId: string, osFilter?: string[]): Promise<OccurrencesResult> {
  const params = new URLSearchParams()
  if (osFilter?.length) osFilter.forEach((os) => params.append('os', os))
  const q = params.toString()
  const url = `${API_BASE}/vulnerabilities/${encodeURIComponent(cveId)}/occurrences${q ? `?${q}` : ''}`
  const r = await fetch(url)
  if (!r.ok) throw new Error('Failed to get occurrences')
  return r.json()
}

export async function listBuckets(): Promise<{ buckets: string[] }> {
  const r = await fetch(`${API_BASE}/buckets`)
  if (!r.ok) throw new Error('Failed to list buckets')
  return r.json()
}

export interface ListContentsResult {
  subBuckets: string[]
  entries: { key: string; value: Record<string, unknown> }[]
  totalEntries: number
  page: number
  limit: number
}

export async function listContents(
  bucketName: string,
  path?: string,
  search?: string,
  page?: number,
  limit?: number
): Promise<ListContentsResult> {
  const params = new URLSearchParams()
  if (path) params.set('path', path)
  if (search) params.set('search', search)
  if (page != null) params.set('page', String(page))
  if (limit != null) params.set('limit', String(limit))
  const q = params.toString()
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/contents${q ? `?${q}` : ''}`)
  if (!r.ok) throw new Error('Failed to list contents')
  return r.json()
}

export async function getKeyValue(bucketName: string, key: string, path?: string): Promise<unknown> {
  const params = new URLSearchParams()
  if (path) params.set('path', path)
  const q = params.toString()
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/keys/${encodeURIComponent(key)}${q ? `?${q}` : ''}`)
  if (r.status === 404) return null
  if (!r.ok) throw new Error('Failed to get key value')
  return r.json()
}

export async function getValueAtPath(bucketName: string, path: string, key: string): Promise<unknown> {
  return getKeyValue(bucketName, key, path)
}

export async function getPackageEntries(bucketName: string, packagePath: string): Promise<{ entries: { key: string; value: Record<string, unknown> }[] }> {
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/packages/${encodeURIComponent(packagePath)}`)
  if (!r.ok) throw new Error('Failed to get package entries')
  return r.json()
}

export async function createBucket(name: string, bucketName?: string, parentPath?: string): Promise<{ name: string }> {
  const body: Record<string, string> = { name }
  if (bucketName) body.bucketName = bucketName
  if (parentPath) body.parentPath = parentPath
  const r = await fetch(`${API_BASE}/buckets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Failed to create bucket')
  }
  return r.json()
}

export async function putKeyValue(bucketName: string, key: string, value: unknown, packagePath?: string): Promise<void> {
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/keys`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value, packagePath: packagePath || '' }),
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Failed to put key-value')
  }
}

export async function deleteKey(bucketName: string, key: string, packagePath?: string): Promise<void> {
  const params = new URLSearchParams()
  if (packagePath) params.set('packagePath', packagePath)
  const q = params.toString()
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/keys/${encodeURIComponent(key)}${q ? `?${q}` : ''}`, {
    method: 'DELETE',
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Failed to delete key')
  }
}

export async function deleteBucket(name: string): Promise<void> {
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(name)}`, {
    method: 'DELETE',
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Failed to delete bucket')
  }
}

export async function deleteNestedBucket(bucketName: string, pathToBucket: string): Promise<void> {
  const params = new URLSearchParams({ path: pathToBucket })
  const r = await fetch(`${API_BASE}/buckets/${encodeURIComponent(bucketName)}/buckets?${params.toString()}`, {
    method: 'DELETE',
  })
  if (!r.ok) {
    const err = await r.json().catch(() => ({}))
    throw new Error(err.error || 'Failed to delete bucket')
  }
}
