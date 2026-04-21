import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Trash2 } from 'lucide-react'
import { selectNodes, selectEdges, updateNodeData, renameColumnCascade } from '../../../../store/playgroundSlice'

/* ── Full column editor with types, constraints, FK refs, quality checks, comments, impact analysis ── */
export function ColumnListEditor({ id, columns, columnTypes, columnConstraints, fkReferences, qualityChecks, columnComments, previewMode, dataTypes }) {
  const [adding, setAdding] = useState(false)
  const [newCol, setNewCol] = useState('')
  const [newType, setNewType] = useState('STRING')
  const [editingConstraints, setEditingConstraints] = useState(null)
  const [editingFkRef, setEditingFkRef] = useState(null)
  const [editingQuality, setEditingQuality] = useState(null)
  const [showingImpact, setShowingImpact] = useState(null)
  const [editingComment, setEditingComment] = useState(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [editingColumn, setEditingColumn] = useState(null)
  const [editNameDraft, setEditNameDraft] = useState('')
  const [editTypeDraft, setEditTypeDraft] = useState('STRING')
  const inputRef = useRef(null)
  const dispatch = useDispatch()
  const allNodes = useSelector(selectNodes)
  const allEdges = useSelector(selectEdges)

  useEffect(() => { if (adding && inputRef.current) inputRef.current.focus() }, [adding])

  const constraints = columnConstraints || {}
  const fkRefs = fkReferences || {}
  const qchecks = qualityChecks || {}
  const colComments = columnComments || {}

  const setColumnComment = useCallback((col, comment) => {
    const newComments = { ...colComments, [col]: comment }
    if (!comment) delete newComments[col]
    dispatch(updateNodeData({ nodeId: id, data: { columnComments: newComments } }))
  }, [id, colComments, dispatch])

  const renameColumn = useCallback((oldName, newName, newType) => {
    const trimmed = newName.trim()
    if (!trimmed) return
    const nameChanged = trimmed !== oldName
    if (nameChanged && (columns || []).includes(trimmed)) return

    const rekey = (map) => {
      if (!map || !map[oldName]) return map
      const copy = { ...map }
      const val = copy[oldName]
      delete copy[oldName]
      copy[trimmed] = val
      return copy
    }

    const newColumns = (columns || []).map((c) => (c === oldName ? trimmed : c))
    const newTypes = { ...(nameChanged ? rekey(columnTypes) : (columnTypes || {})) }
    newTypes[trimmed] = newType

    dispatch(updateNodeData({ nodeId: id, data: {
      columns: newColumns,
      columnTypes: newTypes,
      ...(nameChanged ? {
        columnConstraints: rekey(constraints),
        fkReferences: rekey(fkRefs),
        qualityChecks: rekey(qchecks),
        columnComments: rekey(colComments),
      } : {}),
    } }))
    if (nameChanged) {
      dispatch(renameColumnCascade({ sourceNodeId: id, oldName, newName: trimmed }))
    }
    setEditingColumn(null)
  }, [id, columns, columnTypes, constraints, fkRefs, qchecks, colComments, dispatch])

  const toggleConstraint = useCallback((col, constraint) => {
    const current = [...(constraints[col] || [])]
    const idx = current.indexOf(constraint)
    if (idx >= 0) current.splice(idx, 1)
    else current.push(constraint)
    const newConstraints = { ...constraints, [col]: current }
    if (current.length === 0) delete newConstraints[col]
    const updates = { columnConstraints: newConstraints }
    if (constraint === 'FK' && idx >= 0) {
      const newFkRefs = { ...fkRefs }
      delete newFkRefs[col]
      updates.fkReferences = newFkRefs
    }
    dispatch(updateNodeData({ nodeId: id, data: updates }))
  }, [id, constraints, fkRefs, dispatch])

  const setFkReference = useCallback((col, ref) => {
    const newFkRefs = { ...fkRefs, [col]: ref }
    dispatch(updateNodeData({ nodeId: id, data: { fkReferences: newFkRefs } }))
  }, [id, fkRefs, dispatch])

  const QUALITY_OPTIONS = ['non-null', 'positive', 'unique', 'no-blanks', 'in-range']

  const toggleQualityCheck = useCallback((col, check) => {
    const current = [...(qchecks[col] || [])]
    const idx = current.indexOf(check)
    if (idx >= 0) current.splice(idx, 1)
    else current.push(check)
    const newQc = { ...qchecks, [col]: current }
    if (current.length === 0) delete newQc[col]
    dispatch(updateNodeData({ nodeId: id, data: { qualityChecks: newQc } }))
  }, [id, qchecks, dispatch])

  const saveColumn = useCallback((keepAdding) => {
    const trimmed = newCol.trim()
    if (trimmed && !(columns || []).includes(trimmed)) {
      const newTypes = { ...(columnTypes || {}), [trimmed]: newType }
      dispatch(updateNodeData({ nodeId: id, data: { columns: [...(columns || []), trimmed], columnTypes: newTypes } }))
    }
    setNewCol('')
    setNewType('STRING')
    if (!keepAdding) setAdding(false)
    if (keepAdding) setTimeout(() => inputRef.current?.focus(), 0)
  }, [id, columns, newCol, newType, columnTypes, dispatch])

  const remove = useCallback((col) => {
    const newTypes = { ...(columnTypes || {}) }
    delete newTypes[col]
    const newConstraints = { ...constraints }
    delete newConstraints[col]
    const newFkRefs = { ...fkRefs }
    delete newFkRefs[col]
    const newQc = { ...qchecks }
    delete newQc[col]
    const newComments = { ...colComments }
    delete newComments[col]
    dispatch(updateNodeData({ nodeId: id, data: {
      columns: (columns || []).filter((c) => c !== col),
      columnTypes: newTypes,
      columnConstraints: newConstraints,
      fkReferences: newFkRefs,
      qualityChecks: newQc,
      columnComments: newComments,
    } }))
  }, [id, columns, columnTypes, constraints, fkRefs, qchecks, colComments, dispatch])

  const types = columnTypes || {}

  const impactedNodes = useMemo(() => {
    if (!showingImpact) return []
    const col = showingImpact
    const outgoing = {}
    for (const e of allEdges) {
      if (!outgoing[e.source]) outgoing[e.source] = []
      outgoing[e.source].push(e.target)
    }
    const nodeMap = {}
    for (const n of allNodes) nodeMap[n.id] = n
    const visited = new Set()
    const queue = [...(outgoing[id] || [])]
    const results = []
    while (queue.length > 0) {
      const nid = queue.shift()
      if (visited.has(nid)) continue
      visited.add(nid)
      const node = nodeMap[nid]
      if (!node) continue
      const d = node.data || {}
      const hasDirect = (d.columns || []).includes(col)
      const hasSelected = (d.selectedColumns || []).includes(col) || (d.selectedColumns || []).includes('*')
      const hasExpr = (d.expressions || []).some(ex => {
        const m = ex.match(/\bAS\s+(\w+)\s*$/i)
        return m ? m[1] === col : ex.includes(col)
      })
      if (hasDirect || hasSelected || hasExpr) {
        results.push({ id: nid, label: node.data?.label || nid, type: node.data?.objectType || 'table' })
        for (const next of (outgoing[nid] || [])) queue.push(next)
      }
    }
    return results
  }, [showingImpact, id, allNodes, allEdges])

  return (
    <div className="space-y-1">
      <div className="space-y-0.5">
        {(columns || []).map((col) => {
          const colConstraints = constraints[col] || []
          const colQuality = qchecks[col] || []
          return (
          <div key={col} className="flex items-center gap-1.5 w-full px-2 py-1 rounded-md text-[11px] font-mono
            bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 group/col relative
            hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors">
            <div className="flex items-center gap-1 flex-1 min-w-0">
            {editingColumn === col && !previewMode ? (
              <div className="flex flex-col gap-1.5 w-full">
                <div className="flex items-center gap-1">
                  <input
                    value={editNameDraft}
                    onChange={(e) => setEditNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); renameColumn(col, editNameDraft, editTypeDraft) }
                      else if (e.key === 'Escape') setEditingColumn(null)
                    }}
                    className="flex-1 min-w-0 px-1.5 py-0.5 rounded text-[11px] font-mono bg-white dark:bg-slate-900 outline-none
                      border border-blue-400 dark:border-blue-500 text-emerald-700 dark:text-emerald-300"
                    autoFocus
                  />
                  <select
                    value={editTypeDraft}
                    onChange={(e) => setEditTypeDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); renameColumn(col, editNameDraft, editTypeDraft) }
                      else if (e.key === 'Escape') setEditingColumn(null)
                    }}
                    className="w-24 px-0.5 py-0.5 rounded text-[9px] font-mono bg-white dark:bg-slate-900 outline-none
                      border border-blue-400 dark:border-blue-500 text-slate-600 dark:text-slate-400"
                  >
                    {dataTypes.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    className="flex-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer
                      bg-blue-500 hover:bg-blue-600 text-white transition-colors"
                    onClick={() => renameColumn(col, editNameDraft, editTypeDraft)}
                  >Save</button>
                  <button
                    className="flex-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer
                      bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600
                      text-slate-600 dark:text-slate-300 transition-colors"
                    onClick={() => setEditingColumn(null)}
                  >Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <span
                  className={`truncate ${!previewMode ? 'cursor-pointer hover:underline' : ''}`}
                  onClick={() => {
                    if (previewMode) return
                    setEditingColumn(col)
                    setEditNameDraft(col)
                    setEditTypeDraft(types[col] || 'STRING')
                    setEditingConstraints(null); setEditingQuality(null); setEditingComment(null); setShowingImpact(null)
                  }}
                  title={!previewMode ? 'Click to edit' : undefined}
                >{col}</span>
                {types[col] && (
                  <span
                    className={`text-[9px] text-slate-500 dark:text-slate-500 font-normal shrink-0 ${!previewMode ? 'cursor-pointer hover:underline' : ''}`}
                    onClick={() => {
                      if (previewMode) return
                      setEditingColumn(col)
                      setEditNameDraft(col)
                      setEditTypeDraft(types[col] || 'STRING')
                      setEditingConstraints(null); setEditingQuality(null); setEditingComment(null); setShowingImpact(null)
                    }}
                    title={!previewMode ? 'Click to edit' : undefined}
                  >{types[col]}</span>
                )}
                {colConstraints.includes('PK') && <span className="text-[8px] font-bold text-amber-600 dark:text-amber-400 shrink-0" title="Primary Key">PK</span>}
                {colConstraints.includes('FK') && <span className="text-[8px] font-bold text-blue-600 dark:text-blue-400 shrink-0" title={fkRefs[col] ? `FK → ${fkRefs[col]}` : 'Foreign Key'}>FK</span>}
                {colConstraints.includes('NOT_NULL') && <span className="text-[8px] font-bold text-red-500 dark:text-red-400 shrink-0" title="Not Null">NN</span>}
                {colConstraints.includes('UNIQUE') && <span className="text-[8px] font-bold text-purple-600 dark:text-purple-400 shrink-0" title="Unique">UQ</span>}
                {colQuality.length > 0 && (
                  <span className="text-[8px] font-semibold text-teal-600 dark:text-teal-400 shrink-0" title={colQuality.join(', ')}>
                    DQ:{colQuality.length}
                  </span>
                )}
                {colComments[col] && (
                  <span className="relative shrink-0 group/comment">
                    <span className="text-[8px] text-slate-400 dark:text-slate-500 cursor-default">💬</span>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/comment:block z-50
                      bg-slate-800 dark:bg-slate-700 text-white text-[10px] font-sans rounded-md px-2 py-1.5
                      shadow-lg max-w-48 w-max whitespace-pre-wrap break-words pointer-events-none">
                      {colComments[col]}
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800 dark:border-t-slate-700" />
                    </div>
                  </span>
                )}
              </>
            )}
            </div>
            {/* Right-side actions */}
            {!previewMode && editingColumn !== col && (
              <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover/col:opacity-100 transition-opacity">
                <button
                  className="text-[9px] text-slate-400 cursor-pointer hover:text-slate-600 dark:hover:text-slate-300"
                  onClick={() => {
                    if (editingComment === col) { setEditingComment(null) }
                    else { setEditingComment(col); setCommentDraft(colComments[col] || ''); setEditingConstraints(null); setEditingQuality(null); setShowingImpact(null) }
                  }}
                  title={colComments[col] ? 'Edit comment' : 'Add comment'}
                >💬</button>
                <button
                  className="text-red-400 hover:text-red-500 cursor-pointer"
                  onClick={() => remove(col)}
                  title="Delete column"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )}
            {/* Constraint toggle dropdown */}
            {editingConstraints === col && (
              <div className="absolute top-full left-0 z-50 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                rounded-lg shadow-lg w-44 p-1.5">
                <p className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold mb-1 px-1">Constraints</p>
                {[
                  { key: 'PK', label: 'Primary Key', activeText: 'text-amber-600 dark:text-amber-400', activeBg: 'bg-amber-100 dark:bg-amber-900/30 border-amber-400' },
                  { key: 'FK', label: 'Foreign Key', activeText: 'text-blue-600 dark:text-blue-400', activeBg: 'bg-blue-100 dark:bg-blue-900/30 border-blue-400' },
                  { key: 'NOT_NULL', label: 'Not Null', activeText: 'text-red-600 dark:text-red-400', activeBg: 'bg-red-100 dark:bg-red-900/30 border-red-400' },
                  { key: 'UNIQUE', label: 'Unique', activeText: 'text-purple-600 dark:text-purple-400', activeBg: 'bg-purple-100 dark:bg-purple-900/30 border-purple-400' },
                ].map(({ key, label, activeText, activeBg }) => (
                  <button
                    key={key}
                    onClick={() => toggleConstraint(col, key)}
                    className={`w-full text-left px-2 py-1 text-[10px] rounded cursor-pointer flex items-center gap-1.5
                      hover:bg-slate-50 dark:hover:bg-slate-700
                      ${colConstraints.includes(key) ? `${activeText} font-semibold` : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    <span className={`w-3 h-3 rounded border flex items-center justify-center text-[8px]
                      ${colConstraints.includes(key) ? activeBg : 'border-slate-300 dark:border-slate-600'}`}>
                      {colConstraints.includes(key) && '✓'}
                    </span>
                    {label}
                  </button>
                ))}
                {colConstraints.includes('FK') && (
                  <div className="mt-1.5 px-1">
                    <p className="text-[9px] text-slate-500 dark:text-slate-400 mb-0.5">References (table.col)</p>
                    <input
                      value={editingFkRef !== null ? editingFkRef : (fkRefs[col] || '')}
                      onChange={(e) => setEditingFkRef(e.target.value)}
                      onBlur={() => { if (editingFkRef !== null) { setFkReference(col, editingFkRef); setEditingFkRef(null) } }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { setFkReference(col, editingFkRef || ''); setEditingFkRef(null) } }}
                      placeholder="schema.table.column"
                      className="w-full px-1.5 py-0.5 rounded text-[10px] font-mono bg-transparent outline-none
                        border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                        focus:border-blue-400 dark:focus:border-blue-500"
                    />
                  </div>
                )}
              </div>
            )}
            {/* Quality checks toggle dropdown */}
            {editingQuality === col && (
              <div className="absolute top-full left-0 z-50 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                rounded-lg shadow-lg w-40 p-1.5">
                <p className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold mb-1 px-1">Quality Checks</p>
                {QUALITY_OPTIONS.map((check) => (
                  <button
                    key={check}
                    onClick={() => toggleQualityCheck(col, check)}
                    className={`w-full text-left px-2 py-1 text-[10px] rounded cursor-pointer flex items-center gap-1.5
                      hover:bg-slate-50 dark:hover:bg-slate-700
                      ${colQuality.includes(check) ? 'text-teal-600 dark:text-teal-400 font-semibold' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    <span className={`w-3 h-3 rounded border flex items-center justify-center text-[8px]
                      ${colQuality.includes(check) ? 'bg-teal-100 dark:bg-teal-900/30 border-teal-400' : 'border-slate-300 dark:border-slate-600'}`}>
                      {colQuality.includes(check) && '✓'}
                    </span>
                    {check}
                  </button>
                ))}
              </div>
            )}
            {/* Comment popover */}
            {editingComment === col && (
              <div className="absolute top-full left-0 z-50 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                rounded-lg shadow-lg w-52 p-1.5">
                <p className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold mb-1 px-1">Column Comment</p>
                <textarea
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); setColumnComment(col, commentDraft.trim()); setEditingComment(null) } }}
                  placeholder="Add a comment..."
                  rows={2}
                  className="w-full px-1.5 py-1 rounded text-[10px] bg-transparent outline-none resize-none
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    placeholder:text-slate-400 dark:placeholder:text-slate-500
                    focus:border-blue-400 dark:focus:border-blue-500"
                  autoFocus
                />
                <div className="flex items-center justify-between mt-1 px-0.5">
                  <span className="text-[8px] text-slate-400 dark:text-slate-500">Enter to save</span>
                  <div className="flex gap-1">
                    {colComments[col] && (
                      <button
                        onClick={() => { setColumnComment(col, ''); setEditingComment(null) }}
                        className="text-[9px] text-red-400 hover:text-red-500 cursor-pointer"
                      >Clear</button>
                    )}
                    <button
                      onClick={() => { setColumnComment(col, commentDraft.trim()); setEditingComment(null) }}
                      className="text-[9px] text-blue-500 hover:text-blue-600 font-medium cursor-pointer"
                    >Save</button>
                  </div>
                </div>
              </div>
            )}
            {/* Impact analysis popover */}
            {showingImpact === col && (
              <div className="absolute top-full left-0 z-50 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700
                rounded-lg shadow-lg w-52 p-1.5">
                <p className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold mb-1 px-1">
                  Downstream Impact — <span className="text-violet-600 dark:text-violet-400">{col}</span>
                </p>
                {impactedNodes.length === 0 ? (
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 italic px-1 py-1">No downstream nodes reference this column</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto space-y-0.5">
                    {impactedNodes.map((n) => (
                      <div key={n.id} className="flex items-center gap-1.5 px-2 py-1 rounded text-[10px]
                        hover:bg-violet-50 dark:hover:bg-violet-900/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-violet-500 shrink-0" />
                        <span className="text-slate-700 dark:text-slate-300 font-medium truncate">{n.label}</span>
                        <span className="text-[8px] text-slate-400 dark:text-slate-500 ml-auto shrink-0">{n.type}</span>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-[8px] text-slate-400 dark:text-slate-500 mt-1 px-1 border-t border-slate-100 dark:border-slate-700 pt-1">
                  {impactedNodes.length} node{impactedNodes.length !== 1 ? 's' : ''} impacted
                </p>
              </div>
            )}
          </div>
          )
        })}
      </div>
      {adding ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              value={newCol}
              onChange={(e) => setNewCol(e.target.value)}
              placeholder="column_name"
              className="flex-1 min-w-0 px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); saveColumn(true) }
                else if (e.key === 'Enter') { e.preventDefault(); saveColumn(false) }
                else if (e.key === 'Escape') { setAdding(false); setNewCol(''); setNewType('STRING') }
              }}
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="w-24 shrink-0 px-1.5 py-1 rounded text-[10px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-400
                focus:border-blue-400 dark:focus:border-blue-500"
            >
              {dataTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <button className="text-[11px] text-green-500 cursor-pointer shrink-0" onClick={() => saveColumn(false)} title="Add (Enter)">✓</button>
          </div>
          <p className="text-[9px] text-slate-500 dark:text-slate-500">
            Enter to add & close · Shift+Enter to add & continue · Esc to cancel
          </p>
        </div>
      ) : (
        !previewMode && (
          <button
            className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer transition-colors"
            onClick={() => setAdding(true)}
          >
            + add column
          </button>
        )
      )}
    </div>
  )
}
