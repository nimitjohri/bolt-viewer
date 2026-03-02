import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createBucket, putKeyValue } from '../api'

export default function WriteTools() {
  const [bucketName, setBucketName] = useState('')
  const [keyBucket, setKeyBucket] = useState('')
  const [keyPath, setKeyPath] = useState('')
  const [key, setKey] = useState('')
  const [value, setValue] = useState('{}')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const queryClient = useQueryClient()

  const handleCreateBucket = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      await createBucket(bucketName)
      setSuccess(`Bucket "${bucketName}" created`)
      setBucketName('')
      queryClient.invalidateQueries({ queryKey: ['buckets'] })
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const handlePutKey = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      let parsed: unknown
      try {
        parsed = JSON.parse(value)
      } catch {
        setError('Value must be valid JSON')
        return
      }
      await putKeyValue(keyBucket, key, parsed, keyPath || undefined)
      setSuccess('Key-value added')
      setKey('')
      setValue('{}')
      queryClient.invalidateQueries({ queryKey: ['buckets'] })
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="rounded-lg border border-slate-300 bg-slate-100/80 p-4 dark:border-slate-700 dark:bg-slate-800/50">
      <h2 className="mb-4 text-lg font-semibold">Write Tools</h2>
      {error && <div className="mb-2 text-red-600 dark:text-red-400">{error}</div>}
      {success && <div className="mb-2 text-green-600 dark:text-green-400">{success}</div>}

      <form onSubmit={handleCreateBucket} className="mb-6">
        <h3 className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-400">Add new bucket</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={bucketName}
            onChange={(e) => setBucketName(e.target.value)}
            placeholder="Bucket name"
            required
            className="flex-1 rounded border border-slate-400 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-500 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <button type="submit" className="rounded bg-cyan-600 px-4 py-2 hover:bg-cyan-500">
            Create
          </button>
        </div>
      </form>

      <form onSubmit={handlePutKey}>
        <h3 className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-400">Add key-value to bucket</h3>
        <div className="space-y-2">
          <input
            type="text"
            value={keyBucket}
            onChange={(e) => setKeyBucket(e.target.value)}
            placeholder="Bucket name"
            required
            className="w-full rounded border border-slate-400 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-500 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={keyPath}
            onChange={(e) => setKeyPath(e.target.value)}
            placeholder="Package path (e.g. openssl or 10586/kernel, optional)"
            className="w-full rounded border border-slate-400 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-500 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="text"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Key (e.g. CVE-2024-1234)"
            required
            className="w-full rounded border border-slate-400 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-500 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder='{"FixedVersion": "1.0.0"}'
            rows={4}
            className="w-full rounded border border-slate-400 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 placeholder-slate-500 focus:border-cyan-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          />
          <button type="submit" className="rounded bg-cyan-600 px-4 py-2 hover:bg-cyan-500">
            Add key-value
          </button>
        </div>
      </form>
    </div>
  )
}
