import { useState, useCallback, useRef, useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../../store/playgroundSlice'

/* ── Key-value editor for Airflow params dictionary ── */
export function ParamsEditor({ id, params, previewMode }) {
  const [adding, setAdding] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newVal, setNewVal] = useState('')
  const [editingKey, setEditingKey] = useState(null)
  const [editVal, setEditVal] = useState('')
  const keyRef = useRef(null)
  const editRef = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => { if (adding && keyRef.current) keyRef.current.focus() }, [adding])
  useEffect(() => { if (editingKey && editRef.current) { editRef.current.focus(); editRef.current.select() } }, [editingKey])

  const entries = Object.entries(params || {})

  const saveNew = useCallback(() => {
    if (newKey.trim()) {
      const updated = { ...params, [newKey.trim()]: newVal.trim() }
      dispatch(updateNodeData({ nodeId: id, data: { params: updated } }))
    }
    setAdding(false); setNewKey(''); setNewVal('')
  }, [id, params, newKey, newVal, dispatch])

  const saveEdit = useCallback(() => {
    if (editingKey) {
      const updated = { ...params, [editingKey]: editVal }
      dispatch(updateNodeData({ nodeId: id, data: { params: updated } }))
    }
    setEditingKey(null); setEditVal('')
  }, [id, params, editingKey, editVal, dispatch])

  const removeKey = useCallback((key) => {
    const updated = { ...params }
    delete updated[key]
    dispatch(updateNodeData({ nodeId: id, data: { params: updated } }))
  }, [id, params, dispatch])

  return (
    <div className="space-y-1">
      {entries.map(([k, v]) => (
        <div key={k} className="flex items-start gap-1.5 group/param">
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-500 shrink-0">{k}:</span>
          {editingKey === k ? (
            <input
              ref={editRef}
              value={editVal}
              onChange={(e) => setEditVal(e.target.value)}
              onBlur={saveEdit}
              onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingKey(null) }}
              className="flex-1 min-w-0 px-1.5 py-0.5 rounded text-[11px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500"
            />
          ) : (
            <span
              className={`text-[11px] font-mono text-slate-600 dark:text-slate-300 leading-tight break-all whitespace-pre-wrap
                ${!previewMode ? 'cursor-pointer hover:text-blue-500 dark:hover:text-blue-400 transition-colors' : ''}`}
              onClick={() => { if (!previewMode) { setEditingKey(k); setEditVal(typeof v === 'string' ? v : JSON.stringify(v)) } }}
            >
              {typeof v === 'string' ? v : JSON.stringify(v)}
            </span>
          )}
          {!previewMode && (
            <button
              className="text-[10px] text-red-400 opacity-0 group-hover/param:opacity-100 transition-opacity cursor-pointer shrink-0"
              onClick={() => removeKey(k)}
              title="Remove param"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {adding ? (
        <div className="flex items-center gap-1.5">
          <input
            ref={keyRef}
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="key"
            className="w-20 px-1.5 py-0.5 rounded text-[11px] font-mono bg-transparent outline-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
            onKeyDown={(e) => { if (e.key === 'Enter') saveNew(); if (e.key === 'Escape') { setAdding(false); setNewKey(''); setNewVal('') } }}
          />
          <span className="text-[10px] text-slate-400">=</span>
          <input
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            placeholder="value"
            className="flex-1 min-w-0 px-1.5 py-0.5 rounded text-[11px] font-mono bg-transparent outline-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
            onKeyDown={(e) => { if (e.key === 'Enter') saveNew(); if (e.key === 'Escape') { setAdding(false); setNewKey(''); setNewVal('') } }}
          />
          <button className="text-[11px] text-green-500 cursor-pointer shrink-0" onClick={saveNew}>✓</button>
        </div>
      ) : (
        !previewMode && (
          <button
            className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer transition-colors"
            onClick={() => setAdding(true)}
          >
            + add param
          </button>
        )
      )}
    </div>
  )
}
