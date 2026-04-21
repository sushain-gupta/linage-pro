import { useState } from 'react'

function getExprAlias(expr) {
  const asMatch = expr.match(/\bAS\s+(\S+)\s*$/i)
  if (asMatch) return asMatch[1]
  const first = expr.split(/[\s(,]+/)[0]
  return first.length > 30 ? first.slice(0, 30) + '...' : first
}

export default function ExpressionPills({ expressions, columnTraceColumns }) {
  if (!expressions || expressions.length === 0) return null
  const [expanded, setExpanded] = useState(false)
  const MAX = 8
  const show = expanded ? expressions : expressions.slice(0, MAX)
  const rest = expressions.length - MAX
  const tracedSet = columnTraceColumns instanceof Set ? columnTraceColumns : null
  return (
    <div className="flex flex-wrap gap-1">
      {show.map((expr, i) => {
        const exprLower = expr.toLowerCase()
        const isReferenced = tracedSet && [...tracedSet].some((col) => exprLower.includes(col.toLowerCase()))
        return (
          <span key={i} title={expr} className={`relative inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight max-w-[160px] truncate
            ${isReferenced
              ? 'bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 ring-1 ring-violet-400 dark:ring-violet-500'
              : 'bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300'
            }`}>
            {isReferenced && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-violet-500 dark:bg-violet-400" />
            )}
            {getExprAlias(expr)}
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
