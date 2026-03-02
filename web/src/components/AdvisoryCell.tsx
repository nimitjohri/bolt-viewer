import { useState } from 'react'

interface AdvisoryCellProps {
  value: Record<string, unknown>
  onEdit?: (newValue: Record<string, unknown>) => void
  onDelete?: () => void
  readOnly?: boolean
}

function CopyIcon({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className="rounded p-1.5 text-cyan-600 hover:bg-slate-200 hover:text-cyan-500 dark:text-cyan-400 dark:hover:bg-slate-600 dark:hover:text-cyan-300"
      title="Copy"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      </svg>
    </button>
  )
}

function ExpandIcon({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className="rounded p-1.5 text-cyan-600 hover:bg-slate-200 hover:text-cyan-500 dark:text-cyan-400 dark:hover:bg-slate-600 dark:hover:text-cyan-300"
      title="View in modal"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 3h6v6" />
        <path d="M10 14 21 3" />
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      </svg>
    </button>
  )
}

function EditIcon({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className="rounded p-1.5 text-cyan-600 hover:bg-slate-200 hover:text-cyan-500 dark:text-cyan-400 dark:hover:bg-slate-600 dark:hover:text-cyan-300"
      title="Edit"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      </svg>
    </button>
  )
}

function DeleteIcon({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick() }}
      className="rounded p-1.5 text-red-600 hover:bg-slate-200 hover:text-red-500 dark:text-red-400 dark:hover:bg-slate-600 dark:hover:text-red-300"
      title="Delete"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18" />
        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        <line x1="10" x2="10" y1="11" y2="17" />
        <line x1="14" x2="14" y1="11" y2="17" />
      </svg>
    </button>
  )
}

// Check if value is a raw (non-JSON) value stored as {_raw: string}
function isRawValue(value: Record<string, unknown>): value is { _raw: string } {
  const keys = Object.keys(value)
  return keys.length === 1 && keys[0] === '_raw' && typeof value._raw === 'string'
}

export function AdvisoryCell({ value, onEdit, onDelete, readOnly }: AdvisoryCellProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const isRaw = isRawValue(value)
  const jsonStr = isRaw ? value._raw : JSON.stringify(value, null, 2)

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  const copyValue = (_key: string, val: unknown) => {
    copyToClipboard(typeof val === 'string' ? val : JSON.stringify(val))
  }

  const copyAll = () => copyToClipboard(jsonStr)

  return (
    <>
    <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <pre className="max-h-32 overflow-auto text-xs text-slate-500 dark:text-slate-400">
            {isRaw ? (
              <div className="flex items-center gap-1 py-0.5 group">
                <span className="text-slate-700 dark:text-slate-300 break-all">{value._raw}</span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <CopyIcon onClick={() => copyValue('_raw', value._raw)} />
                </span>
              </div>
            ) : (
              Object.entries(value).map(([k, v]) => (
                <div key={k} className="flex items-center gap-1 py-0.5 group">
                  <span className="text-slate-600 dark:text-slate-500">"{k}":</span>
                  <span className="text-slate-700 dark:text-slate-300">{JSON.stringify(v)}</span>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <CopyIcon onClick={() => copyValue(k, v)} />
                  </span>
                </div>
              ))
            )}
          </pre>
        </div>
        <div className="relative flex shrink-0 items-center gap-1">
          {copied && <span className="absolute -top-6 left-0 rounded bg-slate-700 px-2 py-0.5 text-xs">Copied!</span>}
          <ExpandIcon onClick={() => setModalOpen(true)} />
          <CopyIcon onClick={copyAll} />
          {!readOnly && onEdit && <EditIcon onClick={() => setEditModalOpen(true)} />}
          {!readOnly && onDelete && <DeleteIcon onClick={onDelete} />}
        </div>
      </div>

      {modalOpen && (
        <AdvisoryModal
          title="Value"
          value={value}
          isRaw={isRaw}
          onClose={() => setModalOpen(false)}
          onEdit={readOnly ? undefined : onEdit}
          onCopy={copyAll}
        />
      )}

      {editModalOpen && onEdit && (
        <EditAdvisoryModal
          value={value}
          isRaw={isRaw}
          onClose={() => setEditModalOpen(false)}
          onSave={(v) => { onEdit(v); setEditModalOpen(false) }}
        />
      )}
    </>
  )
}

interface AdvisoryModalProps {
  title: string
  value: Record<string, unknown>
  isRaw?: boolean
  onClose: () => void
  onEdit?: (v: Record<string, unknown>) => void
  onCopy: () => void
}

export function AdvisoryModal({ title, value, isRaw, onClose, onEdit, onCopy }: AdvisoryModalProps) {
  const displayStr = isRaw && typeof value._raw === 'string' ? value._raw : JSON.stringify(value, null, 2)
  const [editMode, setEditMode] = useState(false)
  const [editValue, setEditValue] = useState(displayStr)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    onCopy()
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const handleSave = () => {
    if (isRaw) {
      onEdit?.({ _raw: editValue })
      setEditMode(false)
      setError('')
      onClose()
    } else {
      try {
        const parsed = JSON.parse(editValue) as Record<string, unknown>
        onEdit?.(parsed)
        setEditMode(false)
        setError('')
        onClose()
      } catch (e) {
        setError('Invalid JSON')
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          <div className="flex items-center gap-2">
            <button onClick={handleCopy} className="rounded px-3 py-1 text-sm text-cyan-400 hover:bg-slate-200 dark:hover:bg-slate-700">
              {copied ? 'Copied!' : 'Copy'}
            </button>
            {onEdit && (
              editMode ? (
                <>
                  <button onClick={handleSave} className="rounded px-3 py-1 text-sm bg-cyan-600 hover:bg-cyan-500">
                    Save
                  </button>
                  <button onClick={() => { setEditMode(false); setEditValue(displayStr); setError('') }} className="rounded px-3 py-1 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700">
                    Cancel
                  </button>
                </>
              ) : (
                <button onClick={() => setEditMode(true)} className="rounded px-3 py-1 text-sm text-cyan-400 hover:bg-slate-200 dark:hover:bg-slate-700">
                  Edit
                </button>
              )
            )}
            <button onClick={onClose} className="rounded px-3 py-1 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700">
              Close
            </button>
          </div>
        </div>
        <div className="max-h-[70vh] overflow-auto p-4">
          {editMode ? (
            <>
              <textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="h-96 w-full rounded border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-900 p-3 font-mono text-sm text-slate-900 dark:text-slate-100"
                spellCheck={false}
              />
              {error && <p className="mt-2 text-red-400">{error}</p>}
            </>
          ) : (
            <pre className="whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-300">
              {displayStr}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}

interface EditAdvisoryModalProps {
  value: Record<string, unknown>
  isRaw?: boolean
  onClose: () => void
  onSave: (v: Record<string, unknown>) => void
}

function EditAdvisoryModal({ value, isRaw, onClose, onSave }: EditAdvisoryModalProps) {
  const initialStr = isRaw && typeof value._raw === 'string' ? value._raw : JSON.stringify(value, null, 2)
  const [editValue, setEditValue] = useState(initialStr)
  const [error, setError] = useState('')

  const handleSave = () => {
    if (isRaw) {
      onSave({ _raw: editValue })
      onClose()
    } else {
      try {
        const parsed = JSON.parse(editValue) as Record<string, unknown>
        onSave(parsed)
        onClose()
      } catch (e) {
        setError('Invalid JSON')
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-lg border border-slate-400 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <h3 className="text-lg font-semibold">Edit Advisory</h3>
          <div className="flex gap-2">
            <button onClick={handleSave} className="rounded px-3 py-1 text-sm bg-cyan-600 hover:bg-cyan-500">
              Save
            </button>
            <button onClick={onClose} className="rounded px-3 py-1 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700">
              Cancel
            </button>
          </div>
        </div>
        <div className="p-4">
          <textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            className="h-96 w-full rounded border border-slate-400 dark:border-slate-600 bg-slate-200 dark:bg-slate-900 p-3 font-mono text-sm text-slate-900 dark:text-slate-100"
            spellCheck={false}
          />
          {error && <p className="mt-2 text-red-400">{error}</p>}
        </div>
      </div>
    </div>
  )
}
