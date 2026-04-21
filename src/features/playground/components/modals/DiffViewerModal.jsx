import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, Plus, Minus } from 'lucide-react'
import { generateFileDiff } from '../../../../utils/diffUtils'

// SQL keyword highlighting — same regex as SqlPreviewPanel
const SQL_KW =
  /\b(SELECT|DISTINCT|FROM|WHERE|JOIN|LEFT|RIGHT|FULL|INNER|OUTER|CROSS|ON|AND|OR|GROUP\s+BY|ORDER\s+BY|HAVING|LIMIT|CREATE|REPLACE|TABLE|VIEW|MATERIALIZED|DYNAMIC|ICEBERG|EXTERNAL|AS|WITH|INSERT|INTO|VALUES|UPDATE|SET|DELETE|MERGE|USING|WHEN|MATCHED|THEN|UNION|UNION\s+ALL|INTERSECT|EXCEPT|NOT|IN|LIKE|BETWEEN|IS|NULL|EXISTS|CASE|END|ELSE|TARGET_LAG|WAREHOUSE|STRING|VARCHAR|INT|INTEGER|BIGINT|SMALLINT|TINYINT|FLOAT|DOUBLE|DECIMAL|NUMERIC|BOOLEAN|DATE|TIME|TIMESTAMP|TIMESTAMP_LTZ|TIMESTAMP_NTZ|TIMESTAMP_TZ|VARIANT|OBJECT|ARRAY|BINARY|VARBINARY|GEOGRAPHY|GEOMETRY|NUMBER|TEXT|CHAR|ASC|DESC|OVER|PARTITION\s+BY|ROW_NUMBER|RANK|DENSE_RANK|LAG|LEAD|SUM|AVG|COUNT|MIN|MAX|IFF)\b/gi

function highlightLine(text, prefix) {
  if (!text) {
    return (
      <span>
        {prefix}
        {'\u00A0'}
      </span>
    )
  }
  // Comment lines
  if (text.trimStart().startsWith('--')) {
    return (
      <span className="text-slate-500">
        {prefix}
        {text}
      </span>
    )
  }
  const parts = [<span key="pfx">{prefix}</span>]
  let lastIndex = 0
  const regex = new RegExp(SQL_KW.source, 'gi')
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={lastIndex}>{text.slice(lastIndex, match.index)}</span>)
    }
    parts.push(
      <span key={match.index} className="font-semibold text-blue-600 dark:text-blue-400">
        {match[0]}
      </span>
    )
    lastIndex = regex.lastIndex
  }
  if (lastIndex < text.length) {
    parts.push(<span key={lastIndex}>{text.slice(lastIndex)}</span>)
  }
  return parts
}

export default function DiffViewerModal({
  open,
  onClose,
  filePath,
  files,
  nodes,
  edges,
  boardType,
}) {
  const panelRef = useRef(null)
  const [copied, setCopied] = useState(false)

  // ESC to close
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  // Click outside to close
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose()
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [open, onClose])

  const diffResult = useMemo(() => {
    if (!open || !filePath || !files?.[filePath]) return null
    return generateFileDiff(filePath, files[filePath], nodes, edges, boardType)
  }, [open, filePath, files, nodes, edges, boardType])

  const handleCopy = useCallback(() => {
    if (!diffResult?.newSql) return
    navigator.clipboard.writeText(diffResult.newSql).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }, [diffResult])

  const fileName = filePath?.split('/').pop() || ''

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm"
        >
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="w-[720px] max-h-[80vh] rounded-2xl overflow-hidden flex flex-col
              bg-white/95 dark:bg-slate-900/95
              border border-slate-200 dark:border-slate-700
              shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate max-w-[320px]">
                  {fileName}
                </h3>
                {diffResult && (
                  <div className="flex items-center gap-1.5">
                    {diffResult.added > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium leading-none
                        bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
                        <Plus size={9} />
                        {diffResult.added}
                      </span>
                    )}
                    {diffResult.removed > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium leading-none
                        bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400">
                        <Minus size={9} />
                        {diffResult.removed}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium
                    bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300
                    hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy Current'}
                </button>
                <button
                  onClick={onClose}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Diff body */}
            <div className="overflow-auto flex-1 p-0">
              {!diffResult ? (
                <div className="px-5 py-8 text-center text-sm text-slate-400 dark:text-slate-500">
                  No changes detected
                </div>
              ) : diffResult.added === 0 && diffResult.removed === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-slate-400 dark:text-slate-500">
                  No differences — content is identical
                </div>
              ) : (
                <div className="font-mono text-[12px] leading-[1.7]">
                  {diffResult.diff.map((entry, i) => {
                    const bgClass =
                      entry.type === 'add'
                        ? 'bg-green-50 dark:bg-green-950/30'
                        : entry.type === 'remove'
                          ? 'bg-red-50 dark:bg-red-950/30'
                          : ''
                    const textClass =
                      entry.type === 'add'
                        ? 'text-green-800 dark:text-green-300'
                        : entry.type === 'remove'
                          ? 'text-red-800 dark:text-red-300'
                          : 'text-slate-700 dark:text-slate-300'
                    const lineNumOld = entry.lineNumOld != null ? String(entry.lineNumOld).padStart(3) : '   '
                    const lineNumNew = entry.lineNumNew != null ? String(entry.lineNumNew).padStart(3) : '   '
                    const marker = entry.type === 'add' ? '+' : entry.type === 'remove' ? '-' : ' '

                    return (
                      <div
                        key={i}
                        className={`flex px-3 ${bgClass} border-b border-slate-100/50 dark:border-slate-800/30`}
                      >
                        <span className="w-8 text-right text-slate-400 dark:text-slate-600 select-none shrink-0">
                          {lineNumOld}
                        </span>
                        <span className="w-8 text-right text-slate-400 dark:text-slate-600 select-none shrink-0">
                          {lineNumNew}
                        </span>
                        <span className={`w-4 text-center select-none shrink-0 font-bold
                          ${entry.type === 'add' ? 'text-green-600 dark:text-green-400' : ''}
                          ${entry.type === 'remove' ? 'text-red-600 dark:text-red-400' : ''}
                          ${entry.type === 'same' ? 'text-slate-300 dark:text-slate-600' : ''}
                        `}>
                          {marker}
                        </span>
                        <span className={`flex-1 whitespace-pre ${textClass}`}>
                          {entry.type === 'same'
                            ? highlightLine(entry.line, '')
                            : entry.line || '\u00A0'
                          }
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
