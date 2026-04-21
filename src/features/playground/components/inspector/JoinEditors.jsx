import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useSelector, useDispatch } from 'react-redux'
import Fuse from 'fuse.js'
import { selectNodes, selectEdges, updateEdgeData } from '../../../../store/playgroundSlice'
import { EDGE_MODES, JOIN_OPERATORS } from '../../constants/inspectorConstants'
import { getParentOutputColumns, colAlias } from '../../utils/inspectorHelpers'

/* ── Column Picker Popover (fuzzy-searchable, grouped by table) ── */
export function ColumnPickerPopover({ value, options, onChange, placeholder = 'column…' }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const paneRef = useRef(null)
  const triggerRef = useRef(null)

  const fuse = useMemo(() => new Fuse(options, {
    keys: ['display'],
    threshold: 0.4,
    distance: 100,
    includeScore: true,
    minMatchCharLength: 1,
  }), [options])

  const filtered = useMemo(() => {
    if (!search.trim()) return options
    return fuse.search(search.trim()).map((h) => h.item)
  }, [search, options, fuse])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const opt of filtered) {
      const g = opt.group || ''
      if (!map.has(g)) map.set(g, [])
      map.get(g).push(opt)
    }
    return [...map.entries()]
  }, [filtered])

  const flatItems = filtered

  useEffect(() => { setActiveIndex(0) }, [filtered])

  useEffect(() => {
    if (open && inputRef.current) setTimeout(() => inputRef.current?.focus(), 50)
  }, [open])

  // Scroll active item into view
  useEffect(() => {
    if (!listRef.current) return
    const items = listRef.current.querySelectorAll('[data-col-item]')
    if (items[activeIndex]) items[activeIndex].scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  // Click outside to close
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (paneRef.current && !paneRef.current.contains(e.target) &&
          triggerRef.current && !triggerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [open])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, flatItems.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (flatItems[activeIndex]) {
        onChange(flatItems[activeIndex].value)
        setOpen(false)
        setSearch('')
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      setSearch('')
    }
  }, [flatItems, activeIndex, onChange])

  const select = useCallback((val) => {
    onChange(val)
    setOpen(false)
    setSearch('')
  }, [onChange])

  const displayValue = value || ''

  return (
    <>
      <button
        ref={triggerRef}
        onClick={() => { setOpen(!open); setSearch('') }}
        className={`flex-1 min-w-0 px-1.5 py-1.5 rounded-lg text-[11px] font-mono text-left truncate
          bg-white dark:bg-slate-800 border cursor-pointer transition-colors
          ${open
            ? 'border-blue-400 dark:border-blue-500'
            : 'border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500'}
          ${displayValue ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-500'}`}
      >
        {displayValue || placeholder}
      </button>

      {open && createPortal(
        <div
          ref={paneRef}
          className="fixed top-14 bottom-0 left-[320px] w-[260px] z-50 flex flex-col
            bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl
            border-r border-slate-300/70 dark:border-slate-700/50 shadow-2xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/30"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-3 py-2.5
            border-b border-slate-200/80 dark:border-slate-700/40 shrink-0">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Column
            </span>
            <button
              onClick={() => { setOpen(false); setSearch('') }}
              className="p-1 rounded-md text-slate-500 dark:text-slate-500
                hover:bg-slate-100 dark:hover:bg-slate-700
                hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            >
              <svg className="w-3 h-3" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 1l12 12M13 1L1 13" />
              </svg>
            </button>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 px-3 py-2 border-b
            border-slate-200/80 dark:border-slate-700/40 shrink-0">
            <svg className="w-3.5 h-3.5 shrink-0 text-slate-400" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M10.5 10.5L14 14" />
            </svg>
            <input
              ref={inputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search columns…"
              className="flex-1 text-[11px] font-mono bg-transparent outline-none
                text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>

          {/* Scrollable column list */}
          <div ref={listRef} className="flex-1 overflow-y-auto py-1">
            {flatItems.length === 0 && (
              <div className="px-3 py-6 text-center text-[11px] text-slate-500 dark:text-slate-500">
                No columns found
              </div>
            )}
            {grouped.map(([group, items]) => (
              <div key={group}>
                {group && (
                  <div className="px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wider
                    text-slate-500 dark:text-slate-500 bg-slate-50/80 dark:bg-slate-800/50 sticky top-0">
                    {group}
                  </div>
                )}
                {items.map((opt) => {
                  const idx = flatItems.indexOf(opt)
                  return (
                    <button
                      key={opt.value}
                      data-col-item
                      onClick={() => select(opt.value)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full text-left px-3 py-1.5 text-[11px] font-mono cursor-pointer transition-colors
                        ${idx === activeIndex
                          ? 'bg-blue-50 dark:bg-blue-900/25 text-blue-700 dark:text-blue-300'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }
                        ${opt.value === value ? 'font-semibold' : ''}`}
                    >
                      {opt.display}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          {/* Footer hint */}
          <div className="px-3 py-2 border-t border-slate-200/80 dark:border-slate-700/40
            text-[10px] text-slate-500 dark:text-slate-500 shrink-0">
            {options.length} column{options.length !== 1 ? 's' : ''} · ↑↓ navigate · Enter select · Esc close
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

/* ── Upstream Joins Editor (shown inside SQL node inspector) ── */
export function UpstreamJoinsEditor({ nodeId, previewMode, joinTypes, setOperations }) {
  const dispatch = useDispatch()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)

  // Find incoming edges to this node, preserving order
  const incomingEdges = useMemo(() => {
    return edges
      .filter((e) => e.target === nodeId)
      .map((e) => ({
        edge: e,
        sourceNode: nodes.find((n) => n.id === e.source),
      }))
      .filter((item) => item.sourceNode)
  }, [edges, nodeId, nodes])

  // Build per-source qualified columns for the left dropdown
  const currentNode = nodes.find((n) => n.id === nodeId)
  const currentLabel = colAlias(currentNode?.data, 'this')

  const sourceColumnGroups = useMemo(() => {
    if (incomingEdges.length === 0) return []
    const groups = []
    // Upstream source tables
    for (const { sourceNode } of incomingEdges) {
      const label = colAlias(sourceNode.data, sourceNode.id)
      const cols = getParentOutputColumns(sourceNode)
      groups.push({ nodeId: sourceNode.id, label, columns: cols })
    }
    // Current node's own expressions (not inherited from parents)
    const exprs = (currentNode?.data?.expressions || []).map((expr) => {
      const m = expr.match(/\bAS\s+(\w+)\s*$/i)
      return m ? m[1] : expr
    })
    if (exprs.length > 0) {
      groups.unshift({ nodeId, label: currentLabel, columns: exprs })
    }
    return groups
  }, [incomingEdges, currentNode?.data?.expressions, nodeId, currentLabel])

  if (incomingEdges.length === 0) return null

  const fromItem = incomingEdges[0]
  const joinItems = incomingEdges.slice(1)
  const fromLabel = colAlias(fromItem.sourceNode.data, 'Source')

  return (
    <div className="space-y-3">
      {/* FROM source (read-only) */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-500 shrink-0">
          FROM
        </span>
        <span className="text-[11px] font-mono font-medium text-emerald-600 dark:text-emerald-400 truncate">
          {fromLabel}
        </span>
      </div>

      {/* JOIN entries */}
      {joinItems.map(({ edge, sourceNode }) => {
        const joinLabel = colAlias(sourceNode.data, 'Source')
        return (
          <UpstreamJoinRow
            key={edge.id}
            edge={edge}
            sourceLabel={joinLabel}
            sourceColumnGroups={sourceColumnGroups}
            rightColumns={getParentOutputColumns(sourceNode)}
            rightTableLabel={joinLabel}
            previewMode={previewMode}
            dispatch={dispatch}
            joinTypes={joinTypes}
            setOperations={setOperations}
          />
        )
      })}
    </div>
  )
}

/* ── Single upstream join row ── */
function UpstreamJoinRow({ edge, sourceLabel, sourceColumnGroups, rightColumns, rightTableLabel, previewMode, dispatch, joinTypes, setOperations }) {
  const edgeData = edge.data || {}

  // Read conditions array from edge data (migrate legacy joinCondition string if present)
  const conditions = useMemo(() => {
    if (Array.isArray(edgeData.joinConditions) && edgeData.joinConditions.length > 0) {
      return edgeData.joinConditions
    }
    // Backwards-compat: migrate old joinCondition string → array
    if (edgeData.joinCondition) {
      const m = edgeData.joinCondition.match(/^\s*(\S+)\s*=\s*(\S+)\s*$/)
      if (m) return [{ left: m[1], right: m[2], operator: 'AND' }]
    }
    return [{ left: '', right: '', operator: 'AND' }]
  }, [edgeData.joinConditions, edgeData.joinCondition])

  const saveConditions = useCallback((newConds) => {
    const cleaned = newConds.filter((c) => c.left || c.right)
    dispatch(updateEdgeData({ edgeId: edge.id, data: { joinConditions: cleaned, joinCondition: undefined } }))
  }, [edge.id, dispatch])

  const saveConditionsDirect = useCallback((newConds) => {
    dispatch(updateEdgeData({ edgeId: edge.id, data: { joinConditions: newConds, joinCondition: undefined } }))
  }, [edge.id, dispatch])

  const updateCondition = useCallback((idx, field, value) => {
    const updated = conditions.map((c, i) => i === idx ? { ...c, [field]: value } : c)
    if (field === 'operator') {
      saveConditionsDirect(updated)
    } else {
      saveConditions(updated)
    }
  }, [conditions, saveConditions, saveConditionsDirect])

  const addCondition = useCallback(() => {
    const updated = [...conditions, { left: '', right: '', operator: 'AND' }]
    saveConditionsDirect(updated)
  }, [conditions, saveConditionsDirect])

  const removeCondition = useCallback((idx) => {
    const updated = conditions.filter((_, i) => i !== idx)
    saveConditionsDirect(updated.length > 0 ? updated : [])
  }, [conditions, saveConditionsDirect])

  const saveJoinType = useCallback((val) => {
    dispatch(updateEdgeData({ edgeId: edge.id, data: { joinType: val, setOperation: '' } }))
  }, [edge.id, dispatch])

  const saveSetOperation = useCallback((val) => {
    dispatch(updateEdgeData({ edgeId: edge.id, data: { setOperation: val, joinType: '' } }))
  }, [edge.id, dispatch])

  const edgeMode = edgeData.setOperation ? 'set' : 'join'
  const saveEdgeMode = useCallback((mode) => {
    if (mode === 'set') {
      dispatch(updateEdgeData({ edgeId: edge.id, data: { setOperation: 'UNION ALL', joinType: '', joinConditions: [] } }))
    } else {
      dispatch(updateEdgeData({ edgeId: edge.id, data: { setOperation: '', joinType: 'JOIN' } }))
    }
  }, [edge.id, dispatch])

  // Build qualified column options for left dropdown (all upstream tables)
  const leftOptions = useMemo(() => {
    return sourceColumnGroups.flatMap(({ label, columns }) =>
      columns.map((col) => ({ value: `${label}.${col}`, display: `${label}.${col}`, group: label }))
    )
  }, [sourceColumnGroups])

  // Build qualified column options for right dropdown (this join's source table)
  const rightOptions = useMemo(() => {
    return rightColumns.map((col) => ({ value: `${rightTableLabel}.${col}`, display: `${rightTableLabel}.${col}` }))
  }, [rightColumns, rightTableLabel])

  // Preview string
  const previewString = useMemo(() => {
    const filled = (Array.isArray(edgeData.joinConditions) ? edgeData.joinConditions : [])
      .filter((c) => c.left && c.right)
    if (filled.length === 0) return ''
    return filled.map((c, i) => {
      const expr = `${c.left} ${c.compOp || '='} ${c.right}`
      if (i === 0) return expr
      return `${c.operator || 'AND'} ${expr}`
    }).join(' ')
  }, [edgeData.joinConditions])

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 bg-slate-50/50 dark:bg-slate-800/30 p-2.5 space-y-2">
      {/* Upstream table label */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-500 shrink-0">
            {edgeMode === 'set' ? 'SET OP' : 'JOIN'}
          </span>
          <span className="text-[11px] font-mono font-medium text-blue-600 dark:text-blue-400 truncate">
            {sourceLabel}
          </span>
        </div>
      </div>

      {/* Edge Mode Toggle (join vs set operation) */}
      {!previewMode && (
        <div className="flex items-center gap-1">
          {EDGE_MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => saveEdgeMode(m.key)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer
                ${edgeMode === m.key
                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-700'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-600 hover:bg-slate-200 dark:hover:bg-slate-600'
                }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {/* Set Operation Mode */}
      {edgeMode === 'set' && (
        <>
          {previewMode ? (
            <span className="text-[11px] font-mono font-semibold text-purple-600 dark:text-purple-400">
              {edgeData.setOperation || 'UNION ALL'}
            </span>
          ) : (
            <select
              value={edgeData.setOperation || 'UNION ALL'}
              onChange={(e) => saveSetOperation(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg text-[11px] font-mono
                bg-white dark:bg-slate-800 border border-purple-300 dark:border-purple-600
                text-purple-700 dark:text-purple-300 outline-none cursor-pointer
                focus:border-purple-400 dark:focus:border-purple-500 transition-colors"
            >
              {setOperations.map((op) => (
                <option key={op.key} value={op.key}>{op.label}</option>
              ))}
            </select>
          )}
        </>
      )}

      {/* Join Mode */}
      {edgeMode === 'join' && (
        <>
          {/* Join Type */}
          {previewMode ? (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {edgeData.joinType || '(none)'}
            </span>
          ) : (
            <select
              value={edgeData.joinType || ''}
              onChange={(e) => saveJoinType(e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg text-[11px] font-mono
                bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600
                text-slate-700 dark:text-slate-300 outline-none cursor-pointer
                focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
            >
              {joinTypes.map((jt) => (
                <option key={jt.key} value={jt.key}>{jt.label}</option>
              ))}
            </select>
          )}

          {/* ON Conditions (multi-row) */}
          {!previewMode && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium">ON conditions</span>
                <button
                  onClick={addCondition}
                  className="text-[10px] text-blue-500 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  + Add condition
                </button>
              </div>

              {conditions.map((cond, idx) => (
                <div key={idx} className="space-y-1">
                  {idx > 0 && (
                    <select
                      value={cond.operator || 'AND'}
                      onChange={(e) => updateCondition(idx, 'operator', e.target.value)}
                      className="px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase
                        bg-slate-100 dark:bg-slate-700 border border-slate-200 dark:border-slate-600
                        text-slate-500 dark:text-slate-400 outline-none cursor-pointer
                        focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                    >
                      <option value="AND">AND</option>
                      <option value="OR">OR</option>
                    </select>
                  )}
                  <div className="flex items-center gap-1">
                    <ColumnPickerPopover
                      value={cond.left}
                      options={leftOptions}
                      onChange={(val) => updateCondition(idx, 'left', val)}
                    />

                    <select
                      value={cond.compOp || '='}
                      onChange={(e) => updateCondition(idx, 'compOp', e.target.value)}
                      className="w-12 shrink-0 px-1 py-1.5 rounded-lg text-[11px] font-mono text-center
                        bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600
                        text-slate-600 dark:text-slate-300 outline-none cursor-pointer
                        focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                    >
                      {JOIN_OPERATORS.map((op) => <option key={op} value={op}>{op}</option>)}
                    </select>

                    <ColumnPickerPopover
                      value={cond.right}
                      options={rightOptions}
                      onChange={(val) => updateCondition(idx, 'right', val)}
                    />

                    {conditions.length > 1 && (
                      <button
                        onClick={() => removeCondition(idx)}
                        className="shrink-0 w-5 h-5 flex items-center justify-center rounded
                          text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20
                          transition-colors cursor-pointer"
                        title="Remove condition"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Preview mode: show conditions */}
          {previewMode && previewString && (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 break-all">
              ON {previewString}
            </span>
          )}
        </>
      )}
    </div>
  )
}
