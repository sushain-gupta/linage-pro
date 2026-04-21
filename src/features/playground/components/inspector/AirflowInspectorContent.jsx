import { useState, useCallback, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useDispatch } from 'react-redux'
import {
  AIRFLOW_OPERATORS,
  POPULAR_OPERATORS,
  TRIGGER_RULES,
  getAirflowColor,
  getAirflowSubtype,
} from '../../../../constants/airflowOperators'
import { OPTIONAL_AIRFLOW_FIELDS } from '../../constants/inspectorConstants'
import { updateNodeData } from '../../../../store/playgroundSlice'
import {
  IconGear, IconTag, IconRetry, IconClock, IconPool, IconGroup, IconColumns, IconChevron, IconSearch,
} from '../../../../components/icons'
import Section from '../../../../components/Section'
import { InlineTextEditor, ToggleEditor, NumberEditor, RemoveFieldButton } from './GenericEditors'
import { ParamsEditor } from './ParamsEditor'

/* ── Operator search panel (rendered as portal) ── */
export function OperatorSearchPanel({ operatorType, onSelect, onClose }) {
  const [search, setSearch] = useState('')
  const inputRef = useRef(null)
  const panelRef = useRef(null)

  useEffect(() => { if (inputRef.current) inputRef.current.focus() }, [])
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleBackdrop = useCallback((e) => {
    if (panelRef.current && !panelRef.current.contains(e.target)) onClose()
  }, [onClose])

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && search.trim()) onSelect(search.trim())
  }, [search, onSelect])

  const lowerSearch = search.toLowerCase()
  const filtered = AIRFLOW_OPERATORS.map((group) => ({
    ...group,
    operators: group.operators.filter((op) => op.toLowerCase().includes(lowerSearch)),
  })).filter((g) => g.operators.length > 0)
  const filteredPopular = POPULAR_OPERATORS.filter((op) => op.toLowerCase().includes(lowerSearch))

  return (
    <div
      className="fixed inset-0 z-100 flex items-start justify-center pt-[15vh] bg-black/40 backdrop-blur-sm animate-fade-in"
      onPointerDown={handleBackdrop}
    >
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-2xl overflow-hidden
          bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-700/80">
          <IconSearch />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search operators..."
            className="flex-1 text-sm bg-transparent outline-none
              text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500"
          />
          {operatorType && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full
              bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 shrink-0">
              {operatorType}
            </span>
          )}
        </div>
        <div className="max-h-[50vh] overflow-y-auto">
          {filteredPopular.length > 0 && (
            <div className="px-4 pt-3 pb-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-500 mb-2">Popular</p>
              <div className="flex flex-wrap gap-1.5">
                {filteredPopular.map((op) => (
                  <button
                    key={op}
                    onClick={() => onSelect(op)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono cursor-pointer transition-all border
                      ${op === operatorType
                        ? 'bg-blue-100 dark:bg-blue-900/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-300 dark:hover:border-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20'
                      }`}
                  >
                    {op}
                  </button>
                ))}
              </div>
            </div>
          )}
          {filtered.map((group) => (
            <div key={group.category}>
              <div className="sticky top-0 z-10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider
                text-slate-500 dark:text-slate-500 bg-slate-50/95 dark:bg-slate-900/95
                border-t border-slate-100 dark:border-slate-800 backdrop-blur-sm">
                {group.category}
              </div>
              <div className="px-1">
                {group.operators.map((op) => (
                  <button
                    key={op}
                    onClick={() => onSelect(op)}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer transition-colors
                      ${op === operatorType
                        ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/25'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                  >
                    {op}
                    {op === operatorType && (
                      <span className="ml-2 text-[10px] text-blue-400 dark:text-blue-500">current</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {filtered.length === 0 && search.trim() && (
            <div className="px-4 py-4">
              <button
                onClick={() => onSelect(search.trim())}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-mono cursor-pointer
                  bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/20
                  text-slate-600 dark:text-slate-400 transition-colors"
              >
                Use custom: <span className="text-blue-600 dark:text-blue-400 font-semibold">{search.trim()}</span>
              </button>
            </div>
          )}
          {filtered.length === 0 && !search.trim() && (
            <div className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-500">No operators found</div>
          )}
        </div>
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800
          text-[10px] text-slate-500 dark:text-slate-500 flex items-center gap-3">
          <span><kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px]">Enter</kbd> custom</span>
          <span><kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px]">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  )
}

/* ── Operator type selector ── */
export function OperatorTypeSelector({ id, operatorType, previewMode }) {
  const [open, setOpen] = useState(false)
  const dispatch = useDispatch()

  const handleSelect = useCallback((op) => {
    setOpen(false)
    if (op === operatorType) return
    dispatch(updateNodeData({
      nodeId: id,
      data: { operatorType: op, color: getAirflowColor(op), subtype: getAirflowSubtype(op) },
    }))
  }, [id, operatorType, dispatch])

  return (
    <>
      <div
        className={`inline-flex items-center gap-1 cursor-pointer group/op ${previewMode ? 'pointer-events-none' : ''}`}
        onClick={() => { if (!previewMode) setOpen(true) }}
      >
        <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300 leading-tight break-all whitespace-pre-wrap
          group-hover/op:text-blue-500 dark:group-hover/op:text-blue-400 transition-colors">
          {operatorType}
        </p>
        {!previewMode && (
          <span className="text-slate-500 dark:text-slate-500 opacity-0 group-hover/op:opacity-100 transition-opacity">
            <IconChevron />
          </span>
        )}
      </div>
      {open && createPortal(
        <OperatorSearchPanel operatorType={operatorType} onSelect={handleSelect} onClose={() => setOpen(false)} />,
        document.body,
      )}
    </>
  )
}

/* ── Trigger Rule selector ── */
export function TriggerRuleSelector({ id, triggerRule, previewMode }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const btnRef = useRef(null)
  const dropRef = useRef(null)
  const dispatch = useDispatch()
  const current = triggerRule || 'all_success'

  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target) && !btnRef.current.contains(e.target)) setOpen(false)
    }
    window.addEventListener('pointerdown', handler)
    return () => window.removeEventListener('pointerdown', handler)
  }, [open])

  const handleSelect = useCallback((rule) => {
    setOpen(false)
    if (rule === current) return
    dispatch(updateNodeData({ nodeId: id, data: { triggerRule: rule === 'all_success' ? '' : rule } }))
  }, [id, current, dispatch])

  const handleOpen = useCallback(() => {
    if (previewMode) return
    const rect = btnRef.current?.getBoundingClientRect()
    if (rect) setPos({ top: rect.bottom + 4, left: rect.left })
    setOpen(!open)
  }, [previewMode, open])

  return (
    <div className="relative inline-block">
      <div
        ref={btnRef}
        className={`inline-flex items-center gap-1 cursor-pointer group/tr ${previewMode ? 'pointer-events-none' : ''}`}
        onClick={handleOpen}
      >
        <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-mono leading-tight break-all
          bg-pink-50 dark:bg-pink-900/20 text-pink-700 dark:text-pink-300
          group-hover/tr:ring-1 group-hover/tr:ring-pink-300 dark:group-hover/tr:ring-pink-700 transition-all">
          {current}
        </span>
        {!previewMode && (
          <span className="text-slate-500 dark:text-slate-500 opacity-0 group-hover/tr:opacity-100 transition-opacity">
            <IconChevron />
          </span>
        )}
      </div>
      {open && createPortal(
        <div
          ref={dropRef}
          style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999 }}
          className="w-56 max-h-48 overflow-y-auto rounded-lg
            bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl"
          onWheel={(e) => e.stopPropagation()}
        >
          {TRIGGER_RULES.map((rule) => (
            <button
              key={rule}
              onClick={() => handleSelect(rule)}
              className={`w-full text-left px-3 py-1.5 text-[11px] font-mono cursor-pointer transition-colors
                ${rule === current
                  ? 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-900/25'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
            >
              {rule}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}

/* ── Retries + Retry Delay editor ── */
export function RetriesEditor({ id, retries, retryDelay, previewMode }) {
  const [retriesVal, setRetriesVal] = useState(retries ?? '')
  const [delayVal, setDelayVal] = useState(retryDelay ?? '')
  const dispatch = useDispatch()

  useEffect(() => { setRetriesVal(retries ?? '') }, [retries])
  useEffect(() => { setDelayVal(retryDelay ?? '') }, [retryDelay])

  const saveRetries = useCallback(() => {
    const num = parseInt(retriesVal, 10)
    const val = isNaN(num) ? null : num
    if (val === 0 || val === null) {
      setDelayVal('')
      dispatch(updateNodeData({ nodeId: id, data: { retries: val, retryDelay: null } }))
    } else {
      dispatch(updateNodeData({ nodeId: id, data: { retries: val } }))
    }
  }, [id, retriesVal, dispatch])

  const saveDelay = useCallback(() => {
    const num = parseInt(delayVal, 10)
    dispatch(updateNodeData({ nodeId: id, data: { retryDelay: isNaN(num) ? null : num } }))
  }, [id, delayVal, dispatch])

  const inputClass = "w-16 px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 focus:border-blue-400 dark:focus:border-blue-500"

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-slate-500 dark:text-slate-500">retries:</span>
        <input
          type="number" min="0"
          value={retriesVal}
          onChange={(e) => setRetriesVal(e.target.value)}
          onBlur={saveRetries}
          onKeyDown={(e) => { if (e.key === 'Enter') saveRetries() }}
          disabled={previewMode}
          placeholder="—"
          className={inputClass}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-slate-500 dark:text-slate-500">delay:</span>
        <input
          type="number" min="0"
          value={delayVal}
          onChange={(e) => setDelayVal(e.target.value)}
          onBlur={saveDelay}
          onKeyDown={(e) => { if (e.key === 'Enter') saveDelay() }}
          disabled={previewMode}
          placeholder="—"
          className={inputClass}
        />
        <span className="text-[10px] text-slate-400">s</span>
      </div>
    </div>
  )
}

/* ── Timeout editor ── */
export function TimeoutEditor({ id, timeout, previewMode }) {
  const [val, setVal] = useState(timeout ?? '')
  const dispatch = useDispatch()

  useEffect(() => { setVal(timeout ?? '') }, [timeout])

  const save = useCallback(() => {
    const num = parseInt(val, 10)
    dispatch(updateNodeData({ nodeId: id, data: { executionTimeout: isNaN(num) ? null : num } }))
  }, [id, val, dispatch])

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
      <span className="text-[10px] text-slate-400">seconds</span>
    </div>
  )
}

/* ── Add Field button + spotlight dropdown (Airflow) ── */
export function AddFieldButton({ id, visibleFields, data }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const btnRef = useRef(null)
  const dropRef = useRef(null)
  const inputRef = useRef(null)
  const dispatch = useDispatch()

  const alreadyVisible = new Set(visibleFields || [])
  for (const f of OPTIONAL_AIRFLOW_FIELDS) {
    const v = data[f.key]
    if (v != null && v !== '' && !(typeof v === 'object' && Object.keys(v).length === 0)) {
      alreadyVisible.add(f.key)
    }
  }

  const available = OPTIONAL_AIRFLOW_FIELDS.filter((f) => !alreadyVisible.has(f.key))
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
    const defaults = {
      pool: '', taskGroup: '', params: {}, retryDelay: null,
      priorityWeight: null, queue: '', dependsOnPast: false, waitForDownstream: false,
    }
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

/* ── Airflow Inspector Content ── */
export default function AirflowInspectorContent({ id, data, previewMode }) {
  return (
    <>
      {/* Variable Name */}
      <Section icon={<IconTag />} label="Variable">
        <InlineTextEditor
          id={id} field="varName" value={data.varName || ''} previewMode={previewMode}
          pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
        />
      </Section>

      {/* Operator */}
      {data.operatorType && (
        <Section icon={<IconGear />} label="Operator">
          <OperatorTypeSelector id={id} operatorType={data.operatorType} previewMode={previewMode} />
        </Section>
      )}

      {/* Trigger Rule */}
      <Section icon={<IconTag />} label="Trigger Rule">
        <TriggerRuleSelector id={id} triggerRule={data.triggerRule} previewMode={previewMode} />
      </Section>

      {/* Retries */}
      <Section icon={<IconRetry />} label="Retries">
        <RetriesEditor id={id} retries={data.retries} retryDelay={data.retryDelay} previewMode={previewMode} />
      </Section>

      {/* Execution Timeout */}
      <Section icon={<IconClock />} label="Timeout">
        <TimeoutEditor id={id} timeout={data.executionTimeout} previewMode={previewMode} />
      </Section>

      {/* Pool */}
      {((data.visibleFields || []).includes('pool') || (data.pool && data.pool !== '')) && (
        <Section icon={<IconPool />} label="Pool"
          extra={<RemoveFieldButton id={id} fieldKey="pool" />}>
          <InlineTextEditor
            id={id} field="pool" value={data.pool} previewMode={previewMode}
            pillClass="bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300"
          />
        </Section>
      )}

      {/* Task Group */}
      {((data.visibleFields || []).includes('taskGroup') || (data.taskGroup && data.taskGroup !== '')) && (
        <Section icon={<IconGroup />} label="Task Group"
          extra={<RemoveFieldButton id={id} fieldKey="taskGroup" />}>
          <InlineTextEditor
            id={id} field="taskGroup" value={data.taskGroup} previewMode={previewMode}
            pillClass="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300"
          />
        </Section>
      )}

      {/* Params */}
      {((data.visibleFields || []).includes('params') || (data.params && Object.keys(data.params).length > 0)) && (
        <Section icon={<IconColumns />} label="Params"
          extra={<RemoveFieldButton id={id} fieldKey="params" />}>
          <ParamsEditor id={id} params={data.params || {}} previewMode={previewMode} />
        </Section>
      )}

      {/* Priority Weight */}
      {((data.visibleFields || []).includes('priorityWeight') || data.priorityWeight != null) && (
        <Section icon={<IconTag />} label="Priority Weight"
          extra={<RemoveFieldButton id={id} fieldKey="priorityWeight" />}>
          <NumberEditor id={id} field="priorityWeight" value={data.priorityWeight} previewMode={previewMode} />
        </Section>
      )}

      {/* Queue */}
      {((data.visibleFields || []).includes('queue') || (data.queue && data.queue !== '')) && (
        <Section icon={<IconPool />} label="Queue"
          extra={<RemoveFieldButton id={id} fieldKey="queue" />}>
          <InlineTextEditor
            id={id} field="queue" value={data.queue} previewMode={previewMode}
            pillClass="bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-300"
          />
        </Section>
      )}

      {/* Depends on Past */}
      {((data.visibleFields || []).includes('dependsOnPast') || data.dependsOnPast === true) && (
        <Section icon={<IconRetry />} label="Depends on Past"
          extra={<RemoveFieldButton id={id} fieldKey="dependsOnPast" />}>
          <ToggleEditor id={id} field="dependsOnPast" value={!!data.dependsOnPast} previewMode={previewMode} />
        </Section>
      )}

      {/* Wait for Downstream */}
      {((data.visibleFields || []).includes('waitForDownstream') || data.waitForDownstream === true) && (
        <Section icon={<IconClock />} label="Wait for Downstream"
          extra={<RemoveFieldButton id={id} fieldKey="waitForDownstream" />}>
          <ToggleEditor id={id} field="waitForDownstream" value={!!data.waitForDownstream} previewMode={previewMode} />
        </Section>
      )}

      {/* Add Field */}
      <AddFieldButton id={id} visibleFields={data.visibleFields} data={data} />
    </>
  )
}
