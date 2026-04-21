import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useDispatch } from 'react-redux'
import * as Switch from '@radix-ui/react-switch'
import { updateNodeData } from '../../../../store/playgroundSlice'
import { IconChevron } from '../../../../components/icons'
import { ReadOnlyPillList } from './GenericEditors'

/* ── ORDER BY editor (array of {column, direction}) ── */
export function OrderByEditor({ id, orderBy, availableColumns, columns, previewMode }) {
  const dispatch = useDispatch()
  const allCols = useMemo(() => {
    const set = new Set()
    ;(availableColumns || []).forEach((c) => set.add(c))
    ;(columns || []).forEach((c) => set.add(c))
    return [...set]
  }, [availableColumns, columns])

  const addRow = useCallback(() => {
    const col = allCols[0] || ''
    dispatch(updateNodeData({ nodeId: id, data: { orderBy: [...(orderBy || []), { column: col, direction: 'ASC' }] } }))
  }, [id, orderBy, allCols, dispatch])

  const updateRow = useCallback((idx, field, value) => {
    const next = (orderBy || []).map((r, i) => i === idx ? { ...r, [field]: value } : r)
    dispatch(updateNodeData({ nodeId: id, data: { orderBy: next } }))
  }, [id, orderBy, dispatch])

  const removeRow = useCallback((idx) => {
    dispatch(updateNodeData({ nodeId: id, data: { orderBy: (orderBy || []).filter((_, i) => i !== idx) } }))
  }, [id, orderBy, dispatch])

  if (previewMode) {
    if (!orderBy || orderBy.length === 0) return <span className="text-[11px] text-slate-500 dark:text-slate-500 italic">none</span>
    return (
      <div className="flex flex-wrap gap-1">
        {orderBy.map((r, i) => (
          <span key={i} className="inline-block px-2 py-0.5 rounded-md text-[11px] font-mono leading-tight
            bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300">
            {r.column} {r.direction}
          </span>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      {(orderBy || []).map((row, idx) => (
        <div key={idx} className="flex items-center gap-1">
          <select
            value={row.column}
            onChange={(e) => updateRow(idx, 'column', e.target.value)}
            className="flex-1 min-w-0 text-[11px] px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700
              bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
            {row.column && !allCols.includes(row.column) && <option value={row.column}>{row.column}</option>}
          </select>
          <button
            onClick={() => updateRow(idx, 'direction', row.direction === 'ASC' ? 'DESC' : 'ASC')}
            className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors
              bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
          >
            {row.direction}
          </button>
          <button
            onClick={() => removeRow(idx)}
            className="shrink-0 text-slate-400 hover:text-red-500 dark:hover:text-red-400 cursor-pointer transition-colors text-sm leading-none"
          >
            &times;
          </button>
        </div>
      ))}
      <button
        onClick={addRow}
        className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer transition-colors"
      >
        + add column
      </button>
    </div>
  )
}

/* ── GROUP BY editor (editable pill list with column picker) ── */
export function GroupByEditor({ id, groupBy, availableColumns, columns, previewMode }) {
  const dispatch = useDispatch()
  const [adding, setAdding] = useState(false)
  const [inputVal, setInputVal] = useState('')
  const inputRef = useRef(null)

  const allCols = useMemo(() => {
    const set = new Set()
    ;(availableColumns || []).forEach((c) => set.add(c))
    ;(columns || []).forEach((c) => set.add(c))
    return [...set]
  }, [availableColumns, columns])

  useEffect(() => { if (adding && inputRef.current) inputRef.current.focus() }, [adding])

  const addCol = useCallback((col) => {
    if (!col) return
    const next = [...(groupBy || []), col]
    dispatch(updateNodeData({ nodeId: id, data: { groupBy: next } }))
    setInputVal('')
  }, [id, groupBy, dispatch])

  const removeCol = useCallback((idx) => {
    dispatch(updateNodeData({ nodeId: id, data: { groupBy: (groupBy || []).filter((_, i) => i !== idx) } }))
  }, [id, groupBy, dispatch])

  if (previewMode) {
    if (!groupBy || groupBy.length === 0) return <span className="text-[11px] text-slate-500 dark:text-slate-500 italic">none</span>
    return (
      <ReadOnlyPillList items={groupBy}
        pillClass="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300" />
    )
  }

  const unused = allCols.filter((c) => !(groupBy || []).includes(c))
  const suggestions = inputVal.trim()
    ? unused.filter((c) => c.toLowerCase().includes(inputVal.toLowerCase()))
    : unused

  return (
    <div className="space-y-1.5">
      {(groupBy || []).length > 0 && (
        <div className="flex flex-wrap gap-1">
          {groupBy.map((g, i) => (
            <span key={i} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-mono leading-tight
              bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300">
              {g}
              <button onClick={() => removeCol(i)}
                className="text-indigo-400 hover:text-red-500 dark:hover:text-red-400 cursor-pointer ml-0.5 leading-none">&times;</button>
            </span>
          ))}
        </div>
      )}
      {adding ? (
        <div className="space-y-1">
          <input
            ref={inputRef}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && inputVal.trim()) { addCol(inputVal.trim()); setAdding(false) }
              if (e.key === 'Escape') { setAdding(false); setInputVal('') }
            }}
            onBlur={() => { if (!inputVal.trim()) { setAdding(false); setInputVal('') } }}
            placeholder="Column name..."
            className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
          />
          {suggestions.length > 0 && (
            <div className="max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900">
              {suggestions.slice(0, 10).map((c) => (
                <button key={c}
                  onMouseDown={(e) => { e.preventDefault(); addCol(c); setAdding(false); setInputVal('') }}
                  className="w-full text-left px-2 py-1 text-[11px] font-mono cursor-pointer transition-colors
                    text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >{c}</button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer transition-colors"
        >
          + add column
        </button>
      )}
    </div>
  )
}

/* ── LIMIT editor (number input) ── */
export function LimitEditor({ id, limit, previewMode }) {
  const dispatch = useDispatch()
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(limit != null ? String(limit) : '')
  const inputRef = useRef(null)

  useEffect(() => { setVal(limit != null ? String(limit) : '') }, [limit])
  useEffect(() => { if (editing && inputRef.current) { inputRef.current.focus(); inputRef.current.select() } }, [editing])

  const save = useCallback(() => {
    setEditing(false)
    const num = parseInt(val, 10)
    dispatch(updateNodeData({ nodeId: id, data: { limit: (isNaN(num) || num < 0) ? null : num } }))
  }, [id, val, dispatch])

  if (previewMode) {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-mono leading-tight
        bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300">
        {limit != null ? limit : '—'}
      </span>
    )
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        min="0"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setVal(limit != null ? String(limit) : ''); setEditing(false) } }}
        className="w-24 px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
          border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
          focus:border-blue-400 dark:focus:border-blue-500"
        placeholder="Row count..."
      />
    )
  }

  return (
    <span
      onClick={() => setEditing(true)}
      className="inline-block px-2 py-0.5 rounded-md text-[11px] font-mono leading-tight
        bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300
        cursor-pointer hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600 transition-all"
    >
      {limit != null ? limit : 'click to set'}
    </span>
  )
}

/* ── DISTINCT toggle switch ── */
export function DistinctToggle({ id, distinct, previewMode }) {
  const dispatch = useDispatch()
  return (
    <div className="flex items-center gap-2">
      <Switch.Root
        checked={!!distinct}
        disabled={previewMode}
        onCheckedChange={(checked) => dispatch(updateNodeData({ nodeId: id, data: { distinct: checked } }))}
        className="w-8 h-[18px] rounded-full relative transition-colors
          data-[state=checked]:bg-emerald-500 data-[state=unchecked]:bg-slate-300 dark:data-[state=unchecked]:bg-slate-600
          disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <Switch.Thumb className="block w-3.5 h-3.5 rounded-full bg-white transition-transform
          translate-x-0.5 data-[state=checked]:translate-x-[14px] shadow-sm" />
      </Switch.Root>
      <span className="text-[11px] text-slate-600 dark:text-slate-300">
        {distinct ? 'SELECT DISTINCT' : 'SELECT ALL'}
      </span>
    </div>
  )
}

/* ── Object Type selector (TABLE, VIEW, MVIEW, ICEBERG, etc.) ── */
export function ObjectTypeSelector({ id, objectType, previewMode, currentLabel, objectTypes }) {
  const [open, setOpen] = useState(false)
  const btnRef = useRef(null)
  const dropRef = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target) && !btnRef.current?.contains(e.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [open])

  const current = objectTypes.find((t) => t.key === objectType) || objectTypes[0]

  if (previewMode) {
    return (
      <span className="inline-block px-2 py-0.5 rounded-md text-[11px] font-medium
        bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300">
        {current.label}
      </span>
    )
  }

  return (
    <div className="relative">
      <button
        ref={btnRef}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition-colors
          bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40"
      >
        {current.label}
        <IconChevron />
      </button>
      {open && (
        <div ref={dropRef} className="absolute top-full left-0 mt-1 w-48 rounded-lg overflow-hidden
          bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50">
          {objectTypes.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                if (t.key === 'CTE') {
                  dispatch(updateNodeData({ nodeId: id, data: { objectType: t.key, nodeType: 'operation', subtype: 'cte', cteName: currentLabel || 'cte' } }))
                } else if (objectType === 'CTE') {
                  dispatch(updateNodeData({ nodeId: id, data: { objectType: t.key, nodeType: 'table', subtype: null, cteName: null } }))
                } else {
                  dispatch(updateNodeData({ nodeId: id, data: { objectType: t.key } }))
                }
                setOpen(false)
              }}
              className={`w-full text-left px-3 py-1.5 text-[11px] cursor-pointer transition-colors
                ${t.key === objectType
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Column Selection Manager (checkboxes for available upstream columns) ── */
export function ColumnSelectionManager({ id, availableColumns, selectedColumns, availableColumnTypes, previewMode }) {
  const dispatch = useDispatch()
  const available = availableColumns || []
  const selected = selectedColumns || []
  const isSelectAll = selected.includes('*')

  const toggleSelectAll = useCallback(() => {
    if (isSelectAll) {
      dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: [] } }))
    } else {
      dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: ['*'] } }))
    }
  }, [id, isSelectAll, dispatch])

  const toggleColumn = useCallback((col) => {
    if (isSelectAll) {
      const newSelected = available.filter((c) => c !== col)
      dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: newSelected } }))
    } else if (selected.includes(col)) {
      dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: selected.filter((c) => c !== col) } }))
    } else {
      const newSelected = [...selected, col]
      if (newSelected.length === available.length) {
        dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: ['*'] } }))
      } else {
        dispatch(updateNodeData({ nodeId: id, data: { selectedColumns: newSelected } }))
      }
    }
  }, [id, available, selected, isSelectAll, dispatch])

  if (available.length === 0) {
    return <span className="text-[11px] text-slate-500 dark:text-slate-500 italic">no upstream connections</span>
  }

  const isChecked = (col) => isSelectAll || selected.includes(col)
  const types = availableColumnTypes || {}

  return (
    <div className="space-y-1">
      <label className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors
        ${previewMode ? '' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
        <input
          type="checkbox"
          checked={isSelectAll}
          onChange={previewMode ? undefined : toggleSelectAll}
          disabled={previewMode}
          className="rounded border-slate-300 dark:border-slate-600 text-blue-500 w-3 h-3"
        />
        <span className="text-blue-600 dark:text-blue-400">SELECT *</span>
        <span className="text-slate-500 dark:text-slate-500 text-[10px]">({available.length} cols)</span>
      </label>
      <div className="max-h-40 overflow-y-auto space-y-0.5">
        {available.map((col) => (
          <label key={col} className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors
            ${previewMode ? '' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}>
            <input
              type="checkbox"
              checked={isChecked(col)}
              onChange={previewMode ? undefined : () => toggleColumn(col)}
              disabled={previewMode}
              className="rounded border-slate-300 dark:border-slate-600 text-emerald-500 w-3 h-3"
            />
            <span className={`${isChecked(col) ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}>
              {col}
            </span>
            {types[col] && (
              <span className="text-[9px] text-slate-500 dark:text-slate-500 font-normal ml-auto shrink-0">
                {types[col]}
              </span>
            )}
          </label>
        ))}
      </div>
    </div>
  )
}

/* ── Add Field button for SQL nodes ── */
export function AddSqlFieldButton({ id, visibleFields, data, optionalFields }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const btnRef = useRef(null)
  const dropRef = useRef(null)
  const inputRef = useRef(null)
  const dispatch = useDispatch()

  const alreadyVisible = new Set(visibleFields || [])
  for (const f of optionalFields) {
    const v = data[f.key]
    if (v != null && v !== '') alreadyVisible.add(f.key)
  }

  const available = optionalFields.filter((f) => !alreadyVisible.has(f.key))
  const filtered = query.trim()
    ? available.filter((f) => f.label.toLowerCase().includes(query.toLowerCase()))
    : available

  useEffect(() => { if (open && inputRef.current) inputRef.current.focus() }, [open])

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target) && !btnRef.current?.contains(e.target)) {
        setOpen(false); setQuery('')
      }
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [open])

  const handleSelect = useCallback((fieldKey) => {
    const newVisible = [...(visibleFields || []), fieldKey]
    const defaults = { copy_grants: true, tags: '{}' }
    dispatch(updateNodeData({ nodeId: id, data: { visibleFields: newVisible, [fieldKey]: defaults[fieldKey] ?? '' } }))
    setOpen(false); setQuery('')
  }, [id, visibleFields, dispatch])

  if (available.length === 0) return null

  return (
    <div className="relative mt-2">
      <button
        ref={btnRef}
        className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300
          cursor-pointer transition-colors flex items-center gap-1"
        onClick={() => setOpen(!open)}
      >
        <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
          <line x1="6" y1="2" x2="6" y2="10" /><line x1="2" y1="6" x2="10" y2="6" />
        </svg>
        Add Field
      </button>
      {open && (
        <div
          ref={dropRef}
          className="absolute bottom-full left-0 mb-1 w-56 rounded-lg overflow-hidden
            bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl z-50"
        >
          <div className="px-2 py-1.5 border-b border-slate-200 dark:border-slate-700">
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fields…"
              className="w-full text-[11px] bg-transparent outline-none text-slate-700 dark:text-slate-300
                placeholder-slate-400 dark:placeholder-slate-500"
              onKeyDown={(e) => {
                if (e.key === 'Escape') { setOpen(false); setQuery('') }
                if (e.key === 'Enter' && filtered.length === 1) handleSelect(filtered[0].key)
              }}
            />
          </div>
          <div className="max-h-40 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-[10px] text-slate-400">No fields available</div>
            ) : (
              filtered.map((f) => (
                <button
                  key={f.key}
                  onClick={() => handleSelect(f.key)}
                  className="w-full text-left px-3 py-1.5 text-[11px] cursor-pointer transition-colors
                    text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {f.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
