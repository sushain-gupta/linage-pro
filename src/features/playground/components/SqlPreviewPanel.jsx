import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Copy, Check, ChevronDown, ShieldCheck, Loader2 /* , DollarSign */ } from 'lucide-react'
import { selectNodes, selectEdges } from '../../../store/playgroundSlice'
import { generateSql } from '../../../utils/exportUtils'
import api from '../../../services/api'
import { getDialectConfig } from '../../../config/sqlDialects'

const MODES = [
  { key: 'create', label: 'CREATE' },
  { key: 'select', label: 'SELECT' },
]

// Minimal SQL keyword highlighting for monospace preview
function highlightSql(sql) {
  if (!sql) return null
  const keywords =
    /\b(SELECT|DISTINCT|FROM|WHERE|JOIN|LEFT|RIGHT|FULL|INNER|OUTER|CROSS|ON|AND|OR|GROUP\s+BY|ORDER\s+BY|HAVING|LIMIT|CREATE|REPLACE|TABLE|VIEW|MATERIALIZED|DYNAMIC|ICEBERG|EXTERNAL|AS|WITH|INSERT|INTO|VALUES|UPDATE|SET|DELETE|MERGE|USING|WHEN|MATCHED|THEN|UNION|UNION\s+ALL|INTERSECT|EXCEPT|NOT|IN|LIKE|BETWEEN|IS|NULL|EXISTS|CASE|END|ELSE|TARGET_LAG|WAREHOUSE|STRING|VARCHAR|INT|INTEGER|BIGINT|SMALLINT|TINYINT|FLOAT|DOUBLE|DECIMAL|NUMERIC|BOOLEAN|DATE|TIME|TIMESTAMP|TIMESTAMP_LTZ|TIMESTAMP_NTZ|TIMESTAMP_TZ|VARIANT|OBJECT|ARRAY|BINARY|VARBINARY|GEOGRAPHY|GEOMETRY|NUMBER|TEXT|CHAR|ASC|DESC|OVER|PARTITION\s+BY|ROW_NUMBER|RANK|DENSE_RANK|LAG|LEAD|SUM|AVG|COUNT|MIN|MAX|IFF)\b/gi

  return sql.split('\n').map((line, i) => {
    // Comment lines
    if (line.trimStart().startsWith('--')) {
      return (
        <div key={i} className="text-slate-500 dark:text-slate-500">
          {line}
        </div>
      )
    }
    // Highlight keywords in normal lines
    const parts = []
    let lastIndex = 0
    const regex = new RegExp(keywords.source, 'gi')
    let match
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(
          <span key={`${i}-${lastIndex}`}>
            {line.slice(lastIndex, match.index)}
          </span>
        )
      }
      parts.push(
        <span
          key={`${i}-${match.index}`}
          className="text-blue-600 dark:text-blue-400 font-semibold"
        >
          {match[0]}
        </span>
      )
      lastIndex = regex.lastIndex
    }
    if (lastIndex < line.length) {
      parts.push(<span key={`${i}-${lastIndex}`}>{line.slice(lastIndex)}</span>)
    }
    return <div key={i}>{parts.length > 0 ? parts : line || '\u00A0'}</div>
  })
}

export default function SqlPreviewPanel({ onClose, boardType = 'snowflake' }) {
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const [mode, setMode] = useState('create')
  const [copied, setCopied] = useState(false)
  const [showModeMenu, setShowModeMenu] = useState(false)
  const [validating, setValidating] = useState(false)
  const [validation, setValidation] = useState(null) // { valid, error, statements }
  const menuRef = useRef(null)

  const sql = useMemo(() => generateSql(nodes, edges, mode, boardType), [nodes, edges, mode, boardType])
  const highlighted = useMemo(() => highlightSql(sql), [sql])

  const handleCopy = useCallback(() => {
    if (!sql) return
    navigator.clipboard.writeText(sql).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }, [sql])

  const handleValidate = useCallback(async () => {
    if (!sql) return
    setValidating(true)
    setValidation(null)
    try {
      const { data } = await api.post('/sql/validate', { sql, dialect: getDialectConfig(boardType).sqlDialect })
      setValidation(data)
    } catch {
      setValidation({ valid: false, error: 'Server is not reachable' })
    } finally {
      setValidating(false)
    }
  }, [sql, boardType])

  // ── Cost Estimation (requires live Snowflake connection) ──
  // Uncomment when a Snowflake connection is available.
  //
  // const [estimating, setEstimating] = useState(false)
  // const [costResult, setCostResult] = useState(null) // { estimated, plan, error }
  //
  // const handleEstimateCost = useCallback(async () => {
  //   if (!sql) return
  //   setEstimating(true)
  //   setCostResult(null)
  //   try {
  //     const res = await fetch(`${API_BASE}/sql/estimate-cost`, {
  //       method: 'POST',
  //       headers: { 'Content-Type': 'application/json' },
  //       body: JSON.stringify({ sql }),
  //     })
  //     const data = await res.json()
  //     setCostResult(data)
  //   } catch {
  //     setCostResult({ estimated: false, error: 'Server is not reachable' })
  //   } finally {
  //     setEstimating(false)
  //   }
  // }, [sql])

  // Clear validation when SQL changes
  useEffect(() => {
    setValidation(null)
    // setCostResult(null)
  }, [sql])

  // Close mode menu on outside click
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowModeMenu(false)
      }
    }
    document.addEventListener('pointerdown', handler, true)
    return () => document.removeEventListener('pointerdown', handler, true)
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="absolute top-2 right-2 bottom-2 w-[420px] z-30
        flex flex-col rounded-2xl overflow-hidden
        dark:bg-slate-900/95 bg-white/95
        border dark:border-slate-700/60 border-slate-200/80
        backdrop-blur-xl shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b dark:border-slate-700/60 border-slate-200/80">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold dark:text-slate-200 text-slate-700 tracking-wide uppercase">
            SQL Preview
          </span>

          {/* Mode selector */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowModeMenu((v) => !v)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium
                dark:bg-slate-800 bg-slate-100
                dark:text-slate-400 text-slate-500
                hover:dark:bg-slate-700 hover:bg-slate-200
                transition-colors cursor-pointer"
            >
              {MODES.find((m) => m.key === mode)?.label}
              <ChevronDown size={10} />
            </button>
            {showModeMenu && (
              <div className="absolute top-full mt-1 left-0 min-w-[100px] py-1 rounded-lg
                dark:bg-slate-800 bg-white
                border dark:border-slate-700 border-slate-200
                shadow-xl z-50">
                {MODES.map((m) => (
                  <button
                    key={m.key}
                    onClick={() => { setMode(m.key); setShowModeMenu(false) }}
                    className={`w-full text-left px-3 py-1 text-xs transition-colors cursor-pointer
                      ${mode === m.key
                        ? 'dark:bg-blue-500/20 bg-blue-50 dark:text-blue-400 text-blue-600'
                        : 'dark:text-slate-300 text-slate-600 hover:dark:bg-slate-700/50 hover:bg-slate-100'
                      }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Cost Estimation button (requires live Snowflake connection) */}
          {/* Uncomment when a Snowflake connection is available. */}
          {/*
          <button
            onClick={handleEstimateCost}
            disabled={!sql || estimating}
            title="Estimate query cost (requires Snowflake connection)"
            className="p-1.5 rounded-lg transition-colors cursor-pointer
              dark:text-slate-400 text-slate-500
              hover:dark:bg-slate-700/50 hover:bg-slate-200/50
              hover:dark:text-slate-200 hover:text-slate-700
              disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {estimating ? <Loader2 size={14} className="animate-spin" /> : <DollarSign size={14} />}
          </button>
          */}
          <button
            onClick={handleValidate}
            disabled={!sql || validating}
            title="Validate SQL syntax"
            className="p-1.5 rounded-lg transition-colors cursor-pointer
              dark:text-slate-400 text-slate-500
              hover:dark:bg-slate-700/50 hover:bg-slate-200/50
              hover:dark:text-slate-200 hover:text-slate-700
              disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {validating ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
          </button>
          <button
            onClick={handleCopy}
            title="Copy to clipboard"
            className="p-1.5 rounded-lg transition-colors cursor-pointer
              dark:text-slate-400 text-slate-500
              hover:dark:bg-slate-700/50 hover:bg-slate-200/50
              hover:dark:text-slate-200 hover:text-slate-700"
          >
            {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
          </button>
          <button
            onClick={onClose}
            title="Close preview"
            className="p-1.5 rounded-lg transition-colors cursor-pointer
              dark:text-slate-400 text-slate-500
              hover:dark:bg-slate-700/50 hover:bg-slate-200/50
              hover:dark:text-slate-200 hover:text-slate-700"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* SQL Content */}
      <div className="flex-1 overflow-auto p-4">
        {sql ? (
          <pre className="text-[11px] leading-relaxed font-mono dark:text-slate-300 text-slate-700 whitespace-pre-wrap break-words">
            {highlighted}
          </pre>
        ) : (
          <div className="flex items-center justify-center h-full">
            <p className="text-xs dark:text-slate-500 text-slate-500 text-center">
              Add nodes with columns or expressions<br />to see a live SQL preview.
            </p>
          </div>
        )}
      </div>

      {/* Validation result bar */}
      <AnimatePresence>
        {validation && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
            className={`px-4 py-2 text-xs border-t
              ${validation.valid
                ? 'dark:bg-green-500/10 bg-green-50 dark:border-green-500/30 border-green-200 dark:text-green-400 text-green-700'
                : 'dark:bg-red-500/10 bg-red-50 dark:border-red-500/30 border-red-200 dark:text-red-400 text-red-700'
              }`}
          >
            {validation.valid
              ? `Valid SQL — ${validation.statements} statement${validation.statements > 1 ? 's' : ''}`
              : `Invalid — ${validation.error}`
            }
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cost Estimation result bar (requires live Snowflake connection) */}
      {/* Uncomment when a Snowflake connection is available. */}
      {/*
      <AnimatePresence>
        {costResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
            className={`px-4 py-2 text-xs border-t
              ${costResult.estimated
                ? 'dark:bg-blue-500/10 bg-blue-50 dark:border-blue-500/30 border-blue-200 dark:text-blue-400 text-blue-700'
                : 'dark:bg-red-500/10 bg-red-50 dark:border-red-500/30 border-red-200 dark:text-red-400 text-red-700'
              }`}
          >
            {costResult.estimated
              ? `Cost estimate available — ${costResult.plan?.length || 0} plan step(s)`
              : `Cost estimation failed — ${costResult.error}`
            }
          </motion.div>
        )}
      </AnimatePresence>
      */}
    </motion.div>
  )
}
