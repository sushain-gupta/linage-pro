import { memo, useState, useCallback, useRef, useEffect } from 'react'
import { Handle, Position } from 'reactflow'
import { useSelector, useDispatch, useStore } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { updateNodeData, updateNodeLabel, selectPreviewMode, qualifiedNodeName, hasDuplicateName } from '../../store/playgroundSlice'
import { getBadge } from '../../constants/typeBadges'
import { IconColumns, IconFilter, IconGroup, IconJoin, IconGear, IconTag, IconExpression, IconSort, IconLimit, IconDatabase } from '../../components/icons'
import Section from '../../components/Section'
import ColumnPills from './components/ColumnPills'
import TagPills from './components/TagPills'
import ExpressionPills from './components/ExpressionPills'
import AiDescription from './components/AiDescription'
import StatusDropdown from './components/StatusDropdown'
import RoleToggle from './components/RoleToggle'
import StatusBadge from './components/StatusBadge'
import { OVERDUE_COLOR } from '../../constants/statusConfig'
import { ExternalLink, Paperclip } from 'lucide-react'

function getDisplayName(data) {
  if (data.nodeType === 'table') return data.label
  if (data.cteName) return data.cteName
  if (data.subtype === 'contribution' && data.sourceTable) return data.sourceTable
  // For operation nodes, use the first line of label (before any newline details)
  const first = (data.label || '').split('\n')[0]
  // Strip "CTE: name" prefix if present since we show cteName in badge area
  if (first.startsWith('CTE: ') && data.cteName) return data.cteName
  return first || data.label
}

/** Extract short file name from sourceFile / sourceFiles for display on nodes. */
function getFileName(data) {
  const raw = data.sourceFile || (data.sourceFiles && data.sourceFiles[0])
  if (!raw) return null
  // Take only the filename (last segment after /)
  const name = raw.split('/').pop()
  // Strip .sql extension for brevity
  return name?.replace(/\.sql$/i, '') || null
}

function hasStructuredData(data) {
  return (
    (data.columns && data.columns.length > 0) ||
    (data.selectedColumns && data.selectedColumns.length > 0) ||
    (data.expressions && data.expressions.length > 0) ||
    (data.groupBy && data.groupBy.length > 0) ||
    data.where ||
    data.having ||
    data.distinct ||
    data.subqueryOf ||
    data.limit != null ||
    (data.orderBy && data.orderBy.length > 0) ||
    data.targetLag || data.warehouse ||
    (data.mergeConfig && (data.mergeConfig.matchCondition || data.mergeConfig.whenMatched || data.mergeConfig.whenNotMatched)) ||
    (data.truncateConfig && data.truncateConfig.ifExists) ||
    (data.joins && data.joins.length > 0) ||
    (data.joinConditions && data.joinConditions.length > 0) ||
    // Airflow nodes: only show structured body for varName / operatorType (compact view)
    data.varName ||
    data.operatorType
  )
}

function CustomNode({ id, data }) {
  const [editing, setEditing] = useState(false)
  const [labelValue, setLabelValue] = useState(data.label)
  const inputRef = useRef(null)
  const dispatch = useDispatch()
  const previewMode = useSelector(selectPreviewMode)
  const store = useStore()

  const color = data.color || '#64748b'
  const dimmed = data.dimmed
  const highlighted = data.highlighted
  const previewSelected = data.previewSelected
  const impactSource = data.impactSource
  const impactHighlighted = data.impactHighlighted
  const fileHighlighted = data.fileHighlighted

  const badge = getBadge(data)
  const displayName = getDisplayName(data)
  const fileName = getFileName(data)
  const structured = hasStructuredData(data)

  let borderStyle, shadowStyle, bgStyle

  if (previewSelected) {
    borderStyle = `1.5px solid ${color}`
    shadowStyle = `0 0 20px ${color}50, 0 8px 24px rgba(0,0,0,0.25)`
    bgStyle = `${color}12`
  } else if (impactSource) {
    borderStyle = '1.5px solid #3b82f6'
    shadowStyle = '0 0 20px #3b82f650, 0 4px 12px rgba(0,0,0,0.2)'
    bgStyle = '#3b82f612'
  } else if (impactHighlighted) {
    borderStyle = '1.5px solid #f59e0bbb'
    shadowStyle = '0 0 14px #f59e0b38, 0 2px 8px #f59e0b20'
    bgStyle = '#f59e0b0a'
  } else if (highlighted) {
    borderStyle = `1.5px solid ${color}bb`
    shadowStyle = `0 0 14px ${color}38, 0 2px 8px ${color}20`
    bgStyle = `${color}0a`
  } else if (fileHighlighted) {
    borderStyle = `1.5px solid ${color}`
    shadowStyle = `0 0 12px ${color}30, 0 2px 8px rgba(0,0,0,0.1)`
    bgStyle = `${color}08`
  } else if (data.isSelected) {
    borderStyle = `1.5px solid ${color}`
    shadowStyle = `0 0 16px ${color}44, 0 4px 12px rgba(0,0,0,0.15)`
    bgStyle = undefined
  } else {
    borderStyle = `1.5px solid ${color}90`
    shadowStyle = '0 1px 3px rgba(0,0,0,0.1)'
    bgStyle = undefined
  }

  // Overdue override: add orange ring on top of existing styling
  if (data.isOverdue && !data.dimmed) {
    borderStyle = `2px solid ${OVERDUE_COLOR}`
    shadowStyle = `0 0 12px ${OVERDUE_COLOR}40, 0 2px 8px rgba(0,0,0,0.15)`
  }

  useEffect(() => {
    setLabelValue(data.label)
  }, [data.label])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editing])

  const handleLabelDoubleClick = useCallback((e) => {
    if (previewMode) return
    e.stopPropagation()
    setEditing(true)
  }, [previewMode])

  const handleLabelChange = useCallback((e) => {
    const val = e.target.value
    setLabelValue(val)
    // Auto-show alias field as soon as typed value looks like DB.SCHEMA.TABLE
    const parts = val.trim().split('.').filter(Boolean)
    const vf = data.visibleFields || []
    if (parts.length >= 3 && !vf.includes('alias')) {
      dispatch(updateNodeData({ nodeId: id, data: { visibleFields: [...vf, 'alias'] } }))
    }
  }, [id, data.visibleFields, dispatch])

  const handleBlur = useCallback(() => {
    setEditing(false)
    const trimmed = labelValue.trim()
    if (trimmed && trimmed !== data.label) {
      // Check for duplicate qualified name (SQL nodes only)
      if (data.nodeType === 'table') {
        const newQName = qualifiedNodeName({ ...data, label: trimmed })
        const nodes = store.getState().playground.nodes
        if (hasDuplicateName(nodes, id, newQName)) {
          toast.error(`A node named "${trimmed}" already exists in this schema`)
          setLabelValue(data.label)
          return
        }
      }
      dispatch(updateNodeLabel({ id, label: trimmed }))
    } else {
      setLabelValue(data.label)
    }
  }, [id, labelValue, data, store, dispatch])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      e.target.blur()
    }
    if (e.key === 'Escape') {
      setLabelValue(data.label)
      setEditing(false)
    }
  }, [data.label])

  return (
    <div
      className={`relative w-72 rounded-xl
        dark:bg-slate-900/90 bg-white/95
        backdrop-blur-sm
        ${dimmed && !data.tourDemo ? 'transition-opacity duration-200 opacity-15' : 'transition-all duration-200'}`}
      style={{
        border: borderStyle,
        boxShadow: shadowStyle,
        backgroundColor: bgStyle,
      }}
      {...(data.tourDemo ? { 'data-tour': 'tour-demo-node' } : {})}
    >
      {/* ── Header ── */}
      <div
        className="px-3 py-2 flex items-center gap-2"
        onDoubleClick={handleLabelDoubleClick}
      >
        {badge && !data.nodeType && data.taskRole && !previewMode ? (
          <RoleToggle nodeId={id} taskRole={data.taskRole} />
        ) : badge && (
          <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${badge.bg}`}>
            {badge.label}
          </span>
        )}
        <div className="flex-1 min-w-0">
          {editing ? (
            <textarea
              ref={inputRef}
              value={labelValue}
              onChange={handleLabelChange}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              rows={Math.max(1, labelValue.split('\n').length)}
              className="w-full text-xs font-semibold bg-transparent outline-none resize-none
                dark:text-slate-200 text-slate-800 cursor-text"
            />
          ) : (
            <span className="text-xs font-semibold dark:text-slate-200 text-slate-800 block break-all whitespace-pre-wrap">
              {displayName}
            </span>
          )}
          {fileName && (
            <span className="text-[9px] text-slate-400 dark:text-slate-500 block truncate mt-0.5" title={fileName}>
              {fileName}
            </span>
          )}
        </div>
      </div>

      {/* ── AI Description ── */}
      <AnimatePresence mode="wait">
        {data.aiDescLoading ? (
          <motion.div
            key="ai-loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="px-3 pb-1.5 -mt-0.5"
          >
            <div className="space-y-1">
              <div className="h-2.5 rounded bg-slate-200 dark:bg-slate-700 animate-pulse w-full" />
              <div className="h-2.5 rounded bg-slate-200 dark:bg-slate-700 animate-pulse w-3/4" />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="ai-desc"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <AiDescription id={id} description={data.aiDescription || ''} previewMode={previewMode} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Structured body (only for nodes with metadata) ── */}
      {structured && (
        <div className="px-3 pb-2.5 space-y-2 border-t border-slate-200/60 dark:border-slate-700/60 pt-2 mt-0.5">

          {/* Columns */}
          {data.columns && data.columns.length > 0 && (
            <Section compact icon={<IconColumns size="sm" />} label={`Columns (${data.columns.length})`}>
                <ColumnPills columns={data.columns} columnTypes={data.columnTypes} columnConstraints={data.columnConstraints} qualityChecks={data.qualityChecks} columnTraceColumns={data.columnTraceColumns} onColumnClick={data.onColumnClick} nodeId={id} />
            </Section>
          )}

          {/* Selected Columns (from upstream) */}
          {data.selectedColumns && data.selectedColumns.length > 0 && (
            <Section compact icon={<IconColumns size="sm" />} label="Selected">
              {data.selectedColumns.includes('*') ? (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                  bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-300">
                  * ({(data.availableColumns || []).length} cols)
                </span>
              ) : (
                <ColumnPills columns={data.selectedColumns} columnTraceColumns={data.columnTraceColumns} onColumnClick={data.onColumnClick} nodeId={id} />
              )}
            </Section>
          )}

          {/* Expressions */}
          {data.expressions && data.expressions.length > 0 && (
            <Section compact icon={<IconExpression size="sm" />} label="Expressions">
              <ExpressionPills expressions={data.expressions} columnTraceColumns={data.columnTraceColumns} />
            </Section>
          )}

          {/* JOINs */}
          {data.joins && data.joins.length > 0 && (
            <Section compact icon={<IconJoin size="sm" />} label="Joins">
              {data.joins.map((j, i) => {
                const tracedSet = data.columnTraceColumns instanceof Set ? data.columnTraceColumns : null
                const jLower = j.toLowerCase()
                const isReferenced = tracedSet && [...tracedSet].some((col) => jLower.includes(col.toLowerCase()))
                return (
                  <p key={i} className={`relative text-[10px] font-mono leading-tight break-all whitespace-pre-wrap rounded px-1 py-0.5
                    ${isReferenced
                      ? 'text-violet-700 dark:text-violet-300 bg-violet-100 dark:bg-violet-900/30 ring-1 ring-violet-400 dark:ring-violet-500'
                      : 'text-slate-600 dark:text-slate-300'
                    }`}>
                    {isReferenced && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-violet-500 dark:bg-violet-400" />
                    )}
                    {j}
                  </p>
                )
              })}
            </Section>
          )}

          {/* Join Conditions (contribution nodes) */}
          {data.joinConditions && data.joinConditions.length > 0 && (
            <Section compact icon={<IconJoin size="sm" />} label="Join On">
              {data.joinConditions.map((jc, i) => {
                const tracedSet = data.columnTraceColumns instanceof Set ? data.columnTraceColumns : null
                const jcLower = jc.toLowerCase()
                const isReferenced = tracedSet && [...tracedSet].some((col) => jcLower.includes(col.toLowerCase()))
                return (
                  <p key={i} className={`relative text-[10px] font-mono leading-tight break-all whitespace-pre-wrap rounded px-1 py-0.5
                    ${isReferenced
                      ? 'text-violet-700 dark:text-violet-300 bg-violet-100 dark:bg-violet-900/30 ring-1 ring-violet-400 dark:ring-violet-500'
                      : 'text-slate-600 dark:text-slate-300'
                    }`}>
                    {isReferenced && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-violet-500 dark:bg-violet-400" />
                    )}
                    {jc}
                  </p>
                )
              })}
            </Section>
          )}

          {/* WHERE */}
          {data.where && (
            <Section compact icon={<IconFilter size="sm" />} label="Where">
              <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300 leading-tight break-all whitespace-pre-wrap">
                {data.where}
              </p>
            </Section>
          )}

          {/* GROUP BY */}
          {data.groupBy && data.groupBy.length > 0 && (
            <Section compact icon={<IconGroup size="sm" />} label="Group By">
              <div className="flex flex-wrap gap-1">
                {data.groupBy.map((g, i) => (
                  <span
                    key={i}
                    className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                      bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* HAVING */}
          {data.having && (
            <Section compact icon={<IconFilter size="sm" />} label="Having">
              <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300 leading-tight break-all whitespace-pre-wrap">
                {data.having}
              </p>
            </Section>
          )}

          {/* ORDER BY */}
          {data.orderBy && data.orderBy.length > 0 && (
            <Section compact icon={<IconSort size="sm" />} label="Order By">
              <div className="flex flex-wrap gap-1">
                {data.orderBy.map((r, i) => (
                  <span key={i} className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                    bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300">
                    {r.column} {r.direction}
                  </span>
                ))}
              </div>
            </Section>
          )}

          {/* LIMIT */}
          {data.limit != null && (
            <Section compact icon={<IconLimit size="sm" />} label="Limit">
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300">
                {data.limit}
              </span>
            </Section>
          )}

          {/* DISTINCT badge */}
          {data.distinct && (
            <div className="flex items-center gap-1">
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold leading-tight
                bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300">
                DISTINCT
              </span>
            </div>
          )}

          {/* Subquery badge */}
          {data.subqueryOf && (
            <div className="flex items-center gap-1">
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold leading-tight
                bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300">
                SUBQUERY
              </span>
            </div>
          )}

          {/* Dynamic Table Config */}
          {(data.targetLag || data.warehouse) && (
            <Section compact icon={<IconDatabase size="sm" />} label="Dynamic Table">
              <div className="flex flex-wrap gap-1">
                {data.targetLag && (
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                    bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300">
                    LAG: {data.targetLag}
                  </span>
                )}
                {data.warehouse && (
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                    bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300">
                    WH: {data.warehouse}
                  </span>
                )}
              </div>
            </Section>
          )}

          {/* MERGE Config */}
          {data.mergeConfig && (data.mergeConfig.matchCondition || data.mergeConfig.whenMatched || data.mergeConfig.whenNotMatched) && (
            <div className="flex flex-wrap gap-1">
              {data.mergeConfig.matchCondition && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                  bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 truncate max-w-full">
                  ON: {data.mergeConfig.matchCondition}
                </span>
              )}
              {data.mergeConfig.whenMatched && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                  bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300">
                  MATCHED
                </span>
              )}
              {data.mergeConfig.whenNotMatched && (
                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                  bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300">
                  NOT MATCHED
                </span>
              )}
            </div>
          )}

          {/* TRUNCATE Config */}
          {data.objectType === 'TRUNCATE' && data.truncateConfig?.ifExists && (
            <div className="flex flex-wrap gap-1">
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300">
                IF EXISTS
              </span>
            </div>
          )}

          {/* ── Airflow-specific sections (horizontal row) ── */}
          {(data.varName || data.operatorType) && (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Variable Name */}
              {data.varName && (
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-slate-500 dark:text-slate-500"><IconTag size="sm" /></span>
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 leading-tight truncate">
                    {data.varName}
                  </span>
                </div>
              )}

              {/* Operator pill */}
              {data.operatorType && (
                <div className="flex items-center gap-1">
                  <span className="text-slate-500 dark:text-slate-500"><IconGear size="sm" /></span>
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                    bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300">
                    {data.operatorType}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Trigger Rule */}
          {data.triggerRule && (
            <div className="flex items-center gap-1">
              <span className="text-[9px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-500">
                Trigger
              </span>
              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono leading-tight
                ${data.triggerRule.toLowerCase().includes('all_success')
                  ? 'bg-slate-100 dark:bg-slate-700/40 text-slate-500 dark:text-slate-400'
                  : 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300'}`}>
                {data.triggerRule.replace('TriggerRule.', '')}
              </span>
            </div>
          )}


        </div>
      )}

      {/* ── Tags (generic nodes only) ── */}
      {!data.nodeType && (data.tags?.length > 0 || data.allUpstreamLabels || data.autoManagedTags) && (
        <div className="px-3 pb-2 pt-1">
          <TagPills tags={data.tags} activeTagTrace={data.activeTagTrace} onTagClick={data.onTagClick} nodeId={id} previewMode={previewMode} upstreamTags={data.upstreamTags} allUpstreamLabels={data.allUpstreamLabels} autoManagedTags={data.autoManagedTags} />
        </div>
      )}

      {/* ── Status (generic nodes only) ── */}
      {!data.nodeType && (data.isEndNode || data.derivedStatus) && (
        <div className="px-3 pb-2 pt-1">
          {data.isEndNode && !previewMode ? (
            <StatusDropdown nodeId={id} status={data.status} />
          ) : data.statusGroups ? (
            <div className="flex flex-wrap gap-1">
              {data.statusGroups.map((g) => {
                const isActive = data.activeTagTrace?.nodeId === id && data.activeTagTrace?.status === g.status
                return (
                  <StatusBadge
                    key={g.status}
                    status={g.status}
                    count={g.count}
                    active={isActive}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (data.onTagClick) {
                        const mode = data.hasTagChildren ? undefined : 'edge'
                        // Toggle: if same status trace is active, clear it; otherwise set it
                        if (isActive) {
                          data.onTagClick(data.label, id, undefined, mode) // clear
                        } else {
                          data.onTagClick(data.label, id, g.status, mode)
                        }
                      }
                    }}
                  />
                )
              })}
            </div>
          ) : data.derivedStatus ? (
            <StatusBadge
              status={data.derivedStatus}
              active={data.activeTagTrace?.nodeId === id && !data.activeTagTrace?.status}
              onClick={(e) => {
                e.stopPropagation()
                if (data.onTagClick) {
                  const isActive = data.activeTagTrace?.nodeId === id && !data.activeTagTrace?.status
                  const mode = data.hasTagChildren ? undefined : 'edge'
                  if (isActive) {
                    data.onTagClick(data.label, id, undefined, mode) // clear
                  } else {
                    data.onTagClick(data.label, id, undefined, mode)
                  }
                }
              }}
            />
          ) : null}
          {/* Overdue badge alongside status */}
          {data.isOverdue && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide"
              style={{ backgroundColor: `${OVERDUE_COLOR}20`, color: OVERDUE_COLOR }}>
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: OVERDUE_COLOR }} />
              Due
            </span>
          )}
        </div>
      )}

      {/* ── Compact info line (priority, due date) for generic nodes ── */}
      {!data.nodeType && data.taskRole !== 'person' && (data.dueDate || data.priority) && (
        <div className="px-3 pb-2 flex items-center gap-2 text-[9px] text-slate-500 dark:text-slate-400">
          {data.priority && (
            <span className={`uppercase font-bold tracking-wide ${
              data.priority === 'critical' ? 'text-red-500' :
              data.priority === 'high' ? 'text-amber-500' :
              data.priority === 'medium' ? 'text-blue-500' :
              'text-slate-400'
            }`}>
              {data.priority === 'medium' ? 'med' : data.priority}
            </span>
          )}
          {data.dueDate && (
            <span className={data.isOverdue ? 'font-semibold' : ''} style={data.isOverdue ? { color: OVERDUE_COLOR } : undefined}>
              {new Date(data.dueDate + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>
      )}

      {/* ── Link titles (clickable, up to 2 shown) ── */}
      {!data.nodeType && data.links?.length > 0 && (
        <div className="px-3 pb-1.5 flex flex-col gap-0.5">
          {data.links.slice(0, 2).map((link, i) => (
            <a
              key={i}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1 text-[9px] text-blue-500 hover:text-blue-400 truncate max-w-full transition-colors"
              title={link.url}
            >
              <ExternalLink size={9} className="shrink-0" />
              <span className="truncate">{link.title || link.url}</span>
            </a>
          ))}
          {data.links.length > 2 && (
            <span className="text-[8px] text-slate-400 dark:text-slate-500 pl-2.5">
              +{data.links.length - 2} more
            </span>
          )}
        </div>
      )}

      {/* ── Attachments chip ── */}
      {!data.nodeType && data.attachments?.length > 0 && (
        <div className="px-3 pb-1.5">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-medium bg-slate-100 dark:bg-slate-700/60 text-slate-500 dark:text-slate-400">
            <Paperclip size={9} className="shrink-0" />
            Attachments (+{data.attachments.length})
          </span>
        </div>
      )}

      {/* ── Handles (all 4 sides, each as source + target) ── */}
      {[Position.Left, Position.Right, Position.Top, Position.Bottom].map((pos) => (
        <Handle
          key={`target-${pos}`}
          id={`target-${pos}`}
          type="target"
          position={pos}
          className="!w-2.5 !h-2.5 !rounded-full !border-2
            dark:!border-slate-600 !border-slate-300
            dark:!bg-slate-900 !bg-white
            hover:!border-brand-500 !transition-colors"
        />
      ))}
      {[Position.Left, Position.Right, Position.Top, Position.Bottom].map((pos) => (
        <Handle
          key={`source-${pos}`}
          id={`source-${pos}`}
          type="source"
          position={pos}
          className="!w-2.5 !h-2.5 !rounded-full !border-2
            dark:!border-slate-600 !border-slate-300
            dark:!bg-slate-900 !bg-white
            hover:!border-brand-500 !transition-colors"
        />
      ))}
    </div>
  )
}

function arePropsEqual(prev, next) {
  if (prev.id !== next.id) return false
  const pd = prev.data, nd = next.data
  if (pd === nd) return true
  if (!pd || !nd) return false
  const keys = Object.keys(nd)
  if (keys.length !== Object.keys(pd).length) return false
  for (let i = 0; i < keys.length; i++) {
    if (pd[keys[i]] !== nd[keys[i]]) return false
  }
  return true
}

export default memo(CustomNode, arePropsEqual)
