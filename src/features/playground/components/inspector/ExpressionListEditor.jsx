import { useState, useCallback, useMemo } from 'react'
import { useDispatch } from 'react-redux'
import { updateNodeData } from '../../../../store/playgroundSlice'
import { parseCaseExpression } from '../../utils/inspectorHelpers'

/* ── Editable expression list with structured builder ── */
export function ExpressionListEditor({ id, expressions, columns, availableColumns, previewMode, sqlFunctions }) {
  const [adding, setAdding] = useState(false)
  const [fn, setFn] = useState('SUM')
  const [col, setCol] = useState('')
  const [alias, setAlias] = useState('')
  const [customExpr, setCustomExpr] = useState('')
  // Window function state
  const [partitionBy, setPartitionBy] = useState([])
  const [windowOrderBy, setWindowOrderBy] = useState([])
  // CASE/IFF state
  const [whenClauses, setWhenClauses] = useState([{ when: '', then: '' }])
  const [elseVal, setElseVal] = useState('')
  const [iffCondition, setIffCondition] = useState('')
  const [iffTrue, setIffTrue] = useState('')
  const [iffFalse, setIffFalse] = useState('')
  // Editing state — stores the original expression string being edited (null = adding new)
  const [editingExpr, setEditingExpr] = useState(null)
  const dispatch = useDispatch()

  const allCols = useMemo(() => {
    const set = new Set([...(columns || []), ...(availableColumns || [])])
    return [...set]
  }, [columns, availableColumns])

  const fnMeta = sqlFunctions.find((f) => f.key === fn)
  const isWindow = fnMeta?.window
  const isCase = fn === 'CASE'
  const isIff = fn === 'IFF'
  const isCustom = fn === 'CUSTOM'

  const resetForm = useCallback(() => {
    setAdding(false); setFn('SUM'); setCol(''); setAlias(''); setCustomExpr('')
    setPartitionBy([]); setWindowOrderBy([])
    setWhenClauses([{ when: '', then: '' }]); setElseVal('')
    setIffCondition(''); setIffTrue(''); setIffFalse('')
    setEditingExpr(null)
  }, [])

  const buildExpression = useCallback(() => {
    if (isCustom) return customExpr.trim()

    // IFF
    if (isIff) {
      if (!iffCondition.trim()) return ''
      let expr = `IFF(${iffCondition.trim()}, ${iffTrue.trim() || 'NULL'}, ${iffFalse.trim() || 'NULL'})`
      if (alias.trim()) expr += ` AS ${alias.trim()}`
      return expr
    }

    // CASE
    if (isCase) {
      const validClauses = whenClauses.filter((w) => w.when.trim() && w.then.trim())
      if (validClauses.length === 0) return ''
      let expr = 'CASE'
      for (const w of validClauses) expr += ` WHEN ${w.when.trim()} THEN ${w.then.trim()}`
      if (elseVal.trim()) expr += ` ELSE ${elseVal.trim()}`
      expr += ' END'
      if (alias.trim()) expr += ` AS ${alias.trim()}`
      return expr
    }

    // Window functions
    if (isWindow) {
      const baseFn = fn.replace('_OVER', '')
      const needsCol = !['ROW_NUMBER', 'RANK', 'DENSE_RANK'].includes(fn)
      let expr
      if (fn === 'NTILE') {
        expr = `NTILE(${col || '4'})`
      } else if (fn === 'SUM_OVER' || fn === 'AVG_OVER' || fn === 'COUNT_OVER') {
        expr = col ? `${baseFn}(${col})` : `${baseFn}(*)`
      } else if (needsCol) {
        if (!col) return ''
        expr = `${baseFn}(${col})`
      } else {
        expr = `${baseFn}()`
      }
      // Build OVER clause
      const overParts = []
      if (partitionBy.length > 0) overParts.push(`PARTITION BY ${partitionBy.join(', ')}`)
      if (windowOrderBy.length > 0) overParts.push(`ORDER BY ${windowOrderBy.join(', ')}`)
      expr += ` OVER(${overParts.join(' ')})`
      if (alias.trim()) expr += ` AS ${alias.trim()}`
      return expr
    }

    // Standard aggregate functions
    if (!col) return ''
    let expr
    if (fn === 'COUNT_DISTINCT') {
      expr = `COUNT(DISTINCT ${col})`
    } else {
      expr = `${fn}(${col})`
    }
    if (alias.trim()) expr += ` AS ${alias.trim()}`
    return expr
  }, [fn, col, alias, customExpr, isWindow, isCase, isIff, isCustom, partitionBy, windowOrderBy, whenClauses, elseVal, iffCondition, iffTrue, iffFalse])

  const save = useCallback(() => {
    const result = buildExpression()
    if (!result) { resetForm(); return }
    if (editingExpr) {
      // Replace the original expression with the edited one
      const updated = (expressions || []).map((e) => e === editingExpr ? result : e)
      dispatch(updateNodeData({ nodeId: id, data: { expressions: updated } }))
    } else if (!(expressions || []).includes(result)) {
      dispatch(updateNodeData({ nodeId: id, data: { expressions: [...(expressions || []), result] } }))
    }
    resetForm()
  }, [id, expressions, buildExpression, resetForm, dispatch, editingExpr])

  const remove = useCallback((expr) => {
    dispatch(updateNodeData({ nodeId: id, data: { expressions: (expressions || []).filter((e) => e !== expr) } }))
  }, [id, expressions, dispatch])

  const startEdit = useCallback((expr) => {
    const parsed = parseCaseExpression(expr)
    if (parsed) {
      setFn('CASE')
      setWhenClauses(parsed.whenClauses)
      setElseVal(parsed.elseVal)
      setAlias(parsed.alias)
    } else {
      setFn('CUSTOM')
      setCustomExpr(expr)
    }
    setEditingExpr(expr)
    setAdding(true)
  }, [])

  const canSave = (() => {
    if (isCustom) return customExpr.trim().length > 0
    if (isIff) return iffCondition.trim().length > 0
    if (isCase) return whenClauses.some((w) => w.when.trim() && w.then.trim())
    if (isWindow && ['ROW_NUMBER', 'RANK', 'DENSE_RANK'].includes(fn)) return true
    if (isWindow && fn === 'NTILE') return true
    if (isWindow && (fn === 'SUM_OVER' || fn === 'AVG_OVER' || fn === 'COUNT_OVER')) return true
    return col.length > 0
  })()

  const selectClass = `px-1.5 py-1 rounded text-[11px] font-mono bg-transparent outline-none appearance-none
    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
    focus:border-blue-400 dark:focus:border-blue-500 cursor-pointer`
  const inputClass = `px-1.5 py-1 rounded text-[11px] font-mono bg-transparent outline-none
    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
    focus:border-blue-400 dark:focus:border-blue-500`

  return (
    <div className="space-y-1.5">
      {/* Existing expressions */}
      <div className="flex flex-wrap gap-1">
        {(expressions || []).map((expr) => (
          <span key={expr} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono
            bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 group/expr
            ${!previewMode ? 'cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-900/40' : ''}`}
            onClick={() => { if (!previewMode) startEdit(expr) }}
            title={previewMode ? expr : 'Click to edit'}
          >
            {expr}
            {!previewMode && (
              <button
                className="text-[9px] text-red-400 opacity-0 group-hover/expr:opacity-100 transition-opacity cursor-pointer"
                onClick={(e) => { e.stopPropagation(); remove(expr) }}
              >✕</button>
            )}
          </span>
        ))}
      </div>

      {/* Builder form */}
      {adding ? (
        <div className="space-y-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30">
          {/* Function selector */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">Func</span>
            <select value={fn} onChange={(e) => setFn(e.target.value)} className={`flex-1 min-w-0 ${selectClass}`}>
              {sqlFunctions.map((f) => (
                <option key={f.key} value={f.key}>{f.label} — {f.hint}</option>
              ))}
            </select>
          </div>

          {isCustom ? (
            /* Custom expression free-text */
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">Expr</span>
              <input
                value={customExpr}
                onChange={(e) => setCustomExpr(e.target.value)}
                placeholder="e.g. COALESCE(a, 0) + b AS total"
                className={`flex-1 min-w-0 ${inputClass}`}
                onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }}
                autoFocus
              />
            </div>
          ) : isIff ? (
            /* IFF builder */
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">If</span>
                <input value={iffCondition} onChange={(e) => setIffCondition(e.target.value)}
                  placeholder="condition (e.g. status = 'A')" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} autoFocus />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">True</span>
                <input value={iffTrue} onChange={(e) => setIffTrue(e.target.value)}
                  placeholder="value when true" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">False</span>
                <input value={iffFalse} onChange={(e) => setIffFalse(e.target.value)}
                  placeholder="value when false" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">AS</span>
                <input value={alias} onChange={(e) => setAlias(e.target.value)}
                  placeholder="alias (optional)" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} />
              </div>
            </>
          ) : isCase ? (
            /* CASE builder */
            <>
              {whenClauses.map((wc, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">When</span>
                    <input value={wc.when} onChange={(e) => {
                      const next = [...whenClauses]; next[idx] = { ...next[idx], when: e.target.value }; setWhenClauses(next)
                    }} placeholder="condition" className={`flex-1 min-w-0 ${inputClass}`}
                      onKeyDown={(e) => { if (e.key === 'Escape') resetForm() }} autoFocus={idx === 0} />
                    {whenClauses.length > 1 && (
                      <button onClick={() => setWhenClauses(whenClauses.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-500 cursor-pointer text-sm leading-none">&times;</button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">Then</span>
                    <input value={wc.then} onChange={(e) => {
                      const next = [...whenClauses]; next[idx] = { ...next[idx], then: e.target.value }; setWhenClauses(next)
                    }} placeholder="result value" className={`flex-1 min-w-0 ${inputClass}`}
                      onKeyDown={(e) => { if (e.key === 'Escape') resetForm() }} />
                  </div>
                </div>
              ))}
              <button onClick={() => setWhenClauses([...whenClauses, { when: '', then: '' }])}
                className="text-[10px] text-blue-500 hover:text-blue-600 cursor-pointer">+ add WHEN clause</button>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">Else</span>
                <input value={elseVal} onChange={(e) => setElseVal(e.target.value)}
                  placeholder="default value (optional)" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Escape') resetForm() }} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">AS</span>
                <input value={alias} onChange={(e) => setAlias(e.target.value)}
                  placeholder="alias (optional)" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} />
              </div>
            </>
          ) : isWindow ? (
            /* Window function builder */
            <>
              {/* Column (some window fns don't need it) */}
              {!['ROW_NUMBER', 'RANK', 'DENSE_RANK'].includes(fn) && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">
                    {fn === 'NTILE' ? 'N' : 'Col'}
                  </span>
                  {fn === 'NTILE' ? (
                    <input value={col} onChange={(e) => setCol(e.target.value)}
                      placeholder="4" className={`w-16 ${inputClass}`}
                      onKeyDown={(e) => { if (e.key === 'Escape') resetForm() }} autoFocus />
                  ) : allCols.length > 0 ? (
                    <select value={col} onChange={(e) => setCol(e.target.value)} className={`flex-1 min-w-0 ${selectClass}`}>
                      <option value="">— select column —</option>
                      {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  ) : (
                    <input value={col} onChange={(e) => setCol(e.target.value)}
                      placeholder="column name" className={`flex-1 min-w-0 ${inputClass}`}
                      onKeyDown={(e) => { if (e.key === 'Escape') resetForm() }} autoFocus />
                  )}
                </div>
              )}

              {/* PARTITION BY */}
              <div className="flex items-start gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0 pt-1">Part</span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {partitionBy.map((p, i) => (
                      <span key={i} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono
                        bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300">
                        {p}
                        <button onClick={() => setPartitionBy(partitionBy.filter((_, j) => j !== i))}
                          className="text-indigo-400 hover:text-red-500 cursor-pointer ml-0.5 leading-none">&times;</button>
                      </span>
                    ))}
                  </div>
                  {allCols.length > 0 ? (
                    <select value="" onChange={(e) => { if (e.target.value) setPartitionBy([...partitionBy, e.target.value]); e.target.value = '' }}
                      className={`w-full ${selectClass}`}>
                      <option value="">+ add partition column</option>
                      {allCols.filter((c) => !partitionBy.includes(c)).map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  ) : null}
                </div>
              </div>

              {/* ORDER BY (window) */}
              <div className="flex items-start gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0 pt-1">Sort</span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {windowOrderBy.map((o, i) => (
                      <span key={i} className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono
                        bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300">
                        {o}
                        <button onClick={() => setWindowOrderBy(windowOrderBy.filter((_, j) => j !== i))}
                          className="text-teal-400 hover:text-red-500 cursor-pointer ml-0.5 leading-none">&times;</button>
                      </span>
                    ))}
                  </div>
                  {allCols.length > 0 ? (
                    <select value="" onChange={(e) => { if (e.target.value) setWindowOrderBy([...windowOrderBy, e.target.value]); e.target.value = '' }}
                      className={`w-full ${selectClass}`}>
                      <option value="">+ add order column</option>
                      {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  ) : null}
                </div>
              </div>

              {/* Alias */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">AS</span>
                <input value={alias} onChange={(e) => setAlias(e.target.value)}
                  placeholder="alias (optional)" className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }} />
              </div>
            </>
          ) : (
            <>
              {/* Column selector (standard aggregate) */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">Col</span>
                {allCols.length > 0 ? (
                  <select value={col} onChange={(e) => setCol(e.target.value)} className={`flex-1 min-w-0 ${selectClass}`}>
                    <option value="">— select column —</option>
                    {fn === 'COUNT' && <option value="*">*</option>}
                    {allCols.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : (
                  <input
                    value={col}
                    onChange={(e) => setCol(e.target.value)}
                    placeholder="column name"
                    className={`flex-1 min-w-0 ${inputClass}`}
                    onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }}
                    autoFocus
                  />
                )}
              </div>

              {/* Alias */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 w-10 shrink-0">AS</span>
                <input
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="alias (optional)"
                  className={`flex-1 min-w-0 ${inputClass}`}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canSave) save(); if (e.key === 'Escape') resetForm() }}
                />
              </div>
            </>
          )}

          {/* Preview + actions */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {canSave && (
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-500 truncate">
                {buildExpression()}
              </span>
            )}
            <span className="flex-1" />
            <button className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer" onClick={resetForm}>Cancel</button>
            <button
              className={`text-[10px] cursor-pointer ${canSave ? 'text-green-500 hover:text-green-600' : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'}`}
              onClick={() => { if (canSave) save() }}
              disabled={!canSave}
            >{editingExpr ? 'Save' : 'Add'}</button>
          </div>
        </div>
      ) : (
        !previewMode && (
          <button
            className="text-[10px] text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-blue-300 cursor-pointer transition-colors"
            onClick={() => setAdding(true)}
          >
            + add expression
          </button>
        )
      )}
    </div>
  )
}
