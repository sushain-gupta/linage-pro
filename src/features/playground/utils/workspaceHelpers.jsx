import { Plus, Minus } from 'lucide-react'

/**
 * Build a tree structure from flat file paths.
 * Returns: [{ name, path, type: 'folder', children: [...] }, { name, path, type: 'file', meta }]
 */
export function buildTree(files) {
  const root = { children: {} }
  for (const [path, meta] of Object.entries(files)) {
    const parts = path.split('/')
    let current = root
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      if (i === parts.length - 1) {
        current.children[part] = { type: 'file', name: part, path, meta }
      } else {
        if (!current.children[part]) {
          current.children[part] = { type: 'folder', name: part, path: parts.slice(0, i + 1).join('/'), children: {} }
        }
        current = current.children[part]
      }
    }
  }

  function toArray(node) {
    if (!node.children) return node
    const entries = Object.values(node.children)
    const folders = entries.filter((e) => e.type === 'folder').sort((a, b) => a.name.localeCompare(b.name))
    const fileEntries = entries.filter((e) => e.type === 'file').sort((a, b) => a.name.localeCompare(b.name))
    return [...folders.map((f) => ({ ...f, children: toArray(f).children || toArray(f) })), ...fileEntries]
  }

  const result = toArray(root)
  return Array.isArray(result) ? result : Object.values(result.children || {})
}

export function formatTimestamp(ts) {
  const d = new Date(ts)
  const now = new Date()
  const diffMs = now - d
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function HistoryDiffBadge({ current, snapshot, label }) {
  const diff = current - snapshot
  if (diff === 0) return null
  const isAdd = diff > 0
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-medium leading-none
        ${isAdd
          ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
          : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'
        }`}
    >
      {isAdd ? <Plus size={8} /> : <Minus size={8} />}
      {Math.abs(diff)} {label}
    </span>
  )
}

export const OBJECT_TYPE_COLORS = {
  TABLE: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400',
  VIEW: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
  MATERIALIZED_VIEW: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400',
  ICEBERG: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400',
  EXTERNAL_TABLE: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
  DYNAMIC_TABLE: 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-400',
  MERGE: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400',
  TRUNCATE: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
  CTE: 'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400',
}

export const OBJECT_TYPE_LABELS = {
  TABLE: 'Table',
  VIEW: 'View',
  MATERIALIZED_VIEW: 'Mat. View',
  ICEBERG: 'Iceberg',
  EXTERNAL_TABLE: 'Ext. Table',
  DYNAMIC_TABLE: 'Dyn. Table',
  MERGE: 'Merge',
  TRUNCATE: 'Truncate',
  CTE: 'CTE',
}
