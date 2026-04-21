import { useState } from 'react'

export default function ColumnPills({ columns, columnTypes, columnConstraints, qualityChecks, columnTraceColumns, onColumnClick, nodeId }) {
  const [expanded, setExpanded] = useState(false)
  const MAX = 12
  const show = expanded ? columns : columns.slice(0, MAX)
  const rest = columns.length - MAX
  const tracedSet = columnTraceColumns instanceof Set ? columnTraceColumns : null

  return (
    <div className="flex flex-wrap gap-1">
      {show.map((col) => {
        const isTraced = tracedSet?.has(col)
        const type = columnTypes?.[col]
        const constraint = columnConstraints?.[col]
        const qc = qualityChecks?.[col]
        return (
          <span
            key={col}
            onClick={(e) => { e.stopPropagation(); onColumnClick?.(nodeId, col) }}
            title={[col, type, constraint, qc].filter(Boolean).join(' · ')}
            className={`relative inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
              cursor-pointer hover:ring-1 hover:ring-blue-400
              ${isTraced
                ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 ring-1 ring-violet-400 dark:ring-violet-500'
                : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300'
              }`}
          >
            {isTraced && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-violet-500 dark:bg-violet-400" />
            )}
            {col}
            {type && (
              <span className="text-[8px] opacity-60 ml-0.5 uppercase">{type}</span>
            )}
            {constraint && (
              <span className="text-[8px] font-bold ml-0.5 text-amber-600 dark:text-amber-400">{constraint}</span>
            )}
            {qc && (
              <span className="text-[8px] ml-0.5 text-emerald-600 dark:text-emerald-400">✓</span>
            )}
          </span>
        )
      })}
      {rest > 0 && !expanded && (
        <span
          onClick={(e) => { e.stopPropagation(); setExpanded(true) }}
          className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
            bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-500
            cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-300">
          +{rest} more
        </span>
      )}
      {expanded && rest > 0 && (
        <span
          onClick={(e) => { e.stopPropagation(); setExpanded(false) }}
          className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
            bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-500
            cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-300">
          Show less
        </span>
      )}
    </div>
  )
}
