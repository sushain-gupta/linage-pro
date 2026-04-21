import { useState, useCallback, useRef, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import * as Switch from '@radix-ui/react-switch'
import { updateNodeData } from '../../../../store/playgroundSlice'

/* ── Inline text editor (Pool, Task Group, Queue, Schema, etc.) ── */
export function InlineTextEditor({ id, field, value, previewMode, pillClass, onValidate, placeholder }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value || '')
  const inputRef = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => { setVal(value || '') }, [value])
  useEffect(() => { if (editing && inputRef.current) { inputRef.current.focus(); inputRef.current.select() } }, [editing])

  const save = useCallback(() => {
    setEditing(false)
    const trimmed = val.trim() || ''
    if (onValidate && !onValidate(trimmed)) {
      setVal(value || '')
      return
    }
    dispatch(updateNodeData({ nodeId: id, data: { [field]: trimmed } }))
  }, [id, field, val, value, onValidate, dispatch])

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { setVal(value || ''); setEditing(false) } }}
        className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
          border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
          focus:border-blue-400 dark:focus:border-blue-500"
        placeholder={placeholder || `Enter ${field}...`}
      />
    )
  }

  return (
    <span
      className={`inline-block px-2 py-1 rounded text-[11px] font-mono leading-tight break-all
        ${pillClass}
        ${!previewMode ? 'cursor-pointer hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600 transition-all' : ''}`}
      onClick={() => { if (!previewMode) setEditing(true) }}
    >
      {value || (previewMode ? '—' : (placeholder ? <span className="text-slate-500 dark:text-slate-500 italic">{placeholder}</span> : 'click to set'))}
    </span>
  )
}

/* ── Toggle editor ── */
export function ToggleEditor({ id, field, value, previewMode }) {
  const dispatch = useDispatch()
  return (
    <Switch.Root
      checked={!!value}
      onCheckedChange={(checked) => dispatch(updateNodeData({ nodeId: id, data: { [field]: checked } }))}
      disabled={previewMode}
      className="w-8 h-[18px] rounded-full transition-colors cursor-pointer
        data-[state=checked]:bg-brand-500 data-[state=unchecked]:bg-slate-300 dark:data-[state=unchecked]:bg-slate-600
        disabled:pointer-events-none disabled:opacity-70"
    >
      <Switch.Thumb className="block w-[14px] h-[14px] rounded-full bg-white shadow transition-transform
        data-[state=checked]:translate-x-[14px] data-[state=unchecked]:translate-x-[2px]" />
    </Switch.Root>
  )
}

/* ── Number editor ── */
export function NumberEditor({ id, field, value, previewMode, suffix }) {
  const [val, setVal] = useState(value ?? '')
  const dispatch = useDispatch()

  useEffect(() => { setVal(value ?? '') }, [value])

  const save = useCallback(() => {
    const num = parseInt(val, 10)
    dispatch(updateNodeData({ nodeId: id, data: { [field]: isNaN(num) ? null : num } }))
  }, [id, field, val, dispatch])

  return (
    <div className="flex items-center gap-1">
      <input
        type="number" min="0"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Enter') save() }}
        disabled={previewMode}
        placeholder="—"
        className="w-20 px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
          border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
          focus:border-blue-400 dark:focus:border-blue-500"
      />
      {suffix && <span className="text-[10px] text-slate-400">{suffix}</span>}
    </div>
  )
}

/* ── Remove field button ── */
export function RemoveFieldButton({ id, fieldKey }) {
  const dispatch = useDispatch()
  return (
    <button
      className="ml-auto text-[10px] text-slate-400 hover:text-red-400 opacity-0 group-hover/section:opacity-100 transition-all cursor-pointer shrink-0"
      onClick={() => dispatch(updateNodeData({ nodeId: id, data: { __removeField: fieldKey } }))}
      title="Remove field"
    >
      ✕
    </button>
  )
}

/* ── Read-only pill list (for joins, joinConditions, expressions) ── */
export function ReadOnlyPillList({ items, pillClass }) {
  if (!items || items.length === 0) return <span className="text-[11px] text-slate-500 dark:text-slate-500 italic">none</span>
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item, i) => (
        <span key={i} className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-mono leading-tight break-all ${pillClass}`}>
          {item}
        </span>
      ))}
    </div>
  )
}

/* ── Multiline text editor (for WHERE clauses) ── */
export function MultilineTextEditor({ id, field, value, previewMode, pillClass }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value || '')
  const inputRef = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => { setVal(value || '') }, [value])
  useEffect(() => { if (editing && inputRef.current) { inputRef.current.focus(); inputRef.current.select() } }, [editing])

  const save = useCallback(() => {
    setEditing(false)
    dispatch(updateNodeData({ nodeId: id, data: { [field]: val.trim() || '' } }))
  }, [id, field, val, dispatch])

  if (editing) {
    return (
      <textarea
        ref={inputRef}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Escape') { setVal(value || ''); setEditing(false) } }}
        rows={3}
        className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none resize-y
          border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
          focus:border-blue-400 dark:focus:border-blue-500"
        placeholder={`Enter ${field}...`}
      />
    )
  }

  return (
    <span
      className={`inline-block px-2 py-1 rounded text-[11px] font-mono leading-tight break-all whitespace-pre-wrap
        ${pillClass}
        ${!previewMode ? 'cursor-pointer hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600 transition-all' : ''}`}
      onClick={() => { if (!previewMode) setEditing(true) }}
    >
      {value || (previewMode ? '—' : 'click to set')}
    </span>
  )
}
