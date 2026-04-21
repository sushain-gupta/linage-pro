import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Sparkles, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import {
  selectNodes, selectEdges, selectLastSql,
  updateNodeData, updateNodeLabel,
  qualifiedNodeName, hasDuplicateName,
} from '../../../../store/playgroundSlice'
import { DEFAULT_MODEL } from '../../../../utils/aiConstants'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { API_BASE } from '../../../../services/api'
import { getDialectConfig } from '../../../../config/sqlDialects'
import {
  IconText, IconDesc, IconDatabase, IconTag, IconColumns, IconExpression,
  IconFilter, IconJoin, IconGroup, IconSort, IconLimit, IconDistinct,
  IconGear, IconLink, IconTable, IconMerge, IconTruncate,
} from '../../../../components/icons'
import Section from '../../../../components/Section'
import { InlineTextEditor, MultilineTextEditor, RemoveFieldButton } from './GenericEditors'
import { ObjectTypeSelector, ColumnSelectionManager, OrderByEditor, GroupByEditor, LimitEditor, DistinctToggle, AddSqlFieldButton } from './SqlEditors'
import { ColumnListEditor } from './ColumnListEditor'
import { ExpressionListEditor } from './ExpressionListEditor'
import { UpstreamJoinsEditor } from './JoinEditors'

export default function SqlInspectorContent({ id, data, previewMode, boardType }) {
  const dispatch = useDispatch()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const lastSql = useSelector(selectLastSql)
  const dialectConfig = useMemo(() => getDialectConfig(boardType), [boardType])
  const columns = data.columns || []
  const where = data.where || ''
  const groupBy = data.groupBy || []
  const expressions = data.expressions || []
  const availableColumns = data.availableColumns || []
  const selectedColumns = data.selectedColumns || []
  const orderBy = data.orderBy || []
  const limit = data.limit
  const having = data.having || ''
  const distinct = data.distinct || false

  // ── Title editing (double-click to edit) ──
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleValue, setTitleValue] = useState(data.label || '')
  const titleRef = useRef(null)

  useEffect(() => { setTitleValue(data.label || '') }, [data.label])
  useEffect(() => {
    if (editingTitle && titleRef.current) {
      titleRef.current.focus()
      titleRef.current.select()
    }
  }, [editingTitle])

  const saveTitle = useCallback(() => {
    setEditingTitle(false)
    const trimmed = titleValue.trim()
    if (trimmed && trimmed !== data.label) {
      if (data.nodeType === 'table') {
        const newQName = qualifiedNodeName({ ...data, label: trimmed })
        if (hasDuplicateName(nodes, id, newQName)) {
          toast.error(`A node named "${trimmed}" already exists in this schema`)
          setTitleValue(data.label || '')
          return
        }
      }
      dispatch(updateNodeLabel({ id, label: trimmed }))
    } else {
      setTitleValue(data.label || '')
    }
  }, [id, titleValue, data, nodes, dispatch])

  // ── Description editing ──
  const [editingDesc, setEditingDesc] = useState(false)
  const [descValue, setDescValue] = useState(data.aiDescription || '')
  const descRef = useRef(null)
  const [descGenerating, setDescGenerating] = useState(false)
  const descAbortRef = useRef(null)

  useEffect(() => { setDescValue(data.aiDescription || '') }, [data.aiDescription])
  useEffect(() => {
    if (editingDesc && descRef.current) {
      const el = descRef.current
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
      el.style.height = '0'
      el.style.height = el.scrollHeight + 'px'
    }
  }, [editingDesc])

  const saveDesc = useCallback(() => {
    setEditingDesc(false)
    const trimmed = descValue.trim()
    if (trimmed !== (data.aiDescription || '')) {
      dispatch(updateNodeData({ nodeId: id, data: { aiDescription: trimmed } }))
    }
  }, [id, descValue, data.aiDescription, dispatch])

  // ── AI describe single node ──
  const handleAiDescribe = useCallback(async () => {
    const controller = new AbortController()
    descAbortRef.current = controller
    setDescGenerating(true)
    dispatch(updateNodeData({ nodeId: id, data: { aiDescLoading: true } }))

    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]))
    const upstreamInfo = edges.filter((e) => e.target === id).map((e) => {
      const src = nodeMap[e.source]
      return { label: src?.data?.label || e.source, joinType: e.data?.joinType || '', setOperation: e.data?.setOperation || '' }
    })
    const downstreamInfo = edges.filter((e) => e.source === id).map((e) => nodeMap[e.target]?.data?.label || e.target)
    const nodeList = [{
      id,
      label: data.label || id,
      type: data.nodeType || 'table',
      objectType: data.objectType || '',
      alias: data.alias || '',
      columns: (availableColumns.length ? availableColumns : columns).slice(0, 30),
      selectedColumns: selectedColumns.slice(0, 30),
      expressions: expressions.slice(0, 15),
      where,
      groupBy: groupBy.slice(0, 15),
      having,
      orderBy: orderBy.slice(0, 10),
      limit,
      distinct,
      upstream: upstreamInfo,
      downstream: downstreamInfo.slice(0, 10),
    }]
    let fullText = ''
    try {
      await fetchEventSource(`${API_BASE}/ai/describe-nodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: lastSql || '', nodes: nodeList, model: DEFAULT_MODEL, boardType }),
        signal: controller.signal,
        openWhenHidden: true,
        async onopen(res) {
          if (!res.ok) throw new Error(`Server error: ${res.status}`)
        },
        onmessage(ev) {
          if (ev.data === '[DONE]') return
          try {
            const parsed = JSON.parse(ev.data)
            fullText += parsed.text || ''
          } catch { /* skip malformed chunks */ }
        },
        onerror(err) {
          throw err
        },
      })

      let cleaned = fullText.trim()
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.split('\n').slice(1).join('\n').replace(/```\s*$/, '').trim()
      }
      const descriptions = JSON.parse(cleaned)
      const desc = descriptions?.[id] || ''
      if (desc) {
        dispatch(updateNodeData({ nodeId: id, data: { aiDescription: desc, aiDescLoading: false } }))
      } else {
        dispatch(updateNodeData({ nodeId: id, data: { aiDescLoading: false } }))
        toast.error('AI did not return a description for this node')
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        toast.error('Failed to generate description')
      }
      dispatch(updateNodeData({ nodeId: id, data: { aiDescLoading: false } }))
    } finally {
      descAbortRef.current = null
      setDescGenerating(false)
    }
  }, [id, data.label, data.nodeType, lastSql, dispatch])

  // Use live titleValue for reactive alias detection
  const liveLabel = editingTitle ? titleValue : (data.label || '')
  const liveParts = liveLabel.split('.').filter(Boolean)
  const isQualified = liveParts.length >= 3
  const showAlias = (data.visibleFields || []).includes('alias') || (data.alias && data.alias !== '') || isQualified
  const aliasPlaceholder = isQualified ? liveParts[liveParts.length - 1] : ''

  // Validates that changing a name-related field won't create a duplicate qualified name
  const validateNameField = useCallback((field, newValue) => {
    const proposed = { ...data, [field]: newValue }
    const qName = qualifiedNodeName(proposed)
    if (hasDuplicateName(nodes, id, qName)) {
      toast.error(`Another node already has the name "${qName}"`)
      return false
    }
    return true
  }, [id, data, nodes])

  return (
    <>
      {/* Title (double-click to edit) */}
      <Section icon={<IconText />} label="Name">
        {editingTitle ? (
          <textarea
            ref={titleRef}
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            onBlur={saveTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveTitle() }
              if (e.key === 'Escape') { setTitleValue(data.label || ''); setEditingTitle(false) }
            }}
            rows={Math.max(1, titleValue.split('\n').length)}
            className="w-full px-2 py-1 rounded text-[11px] font-mono font-semibold bg-transparent outline-none resize-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
          />
        ) : (
          <span
            onClick={() => { if (!previewMode) setEditingTitle(true) }}
            className={`inline-block px-2 py-1 rounded text-[11px] font-mono font-semibold leading-tight break-all whitespace-pre-wrap
              bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200
              ${!previewMode ? 'cursor-pointer hover:ring-1 hover:ring-slate-300 dark:hover:ring-slate-600 transition-all' : ''}`}
            title={previewMode ? '' : 'Click to edit'}
          >
            {data.label || 'Untitled'}
          </span>
        )}
      </Section>

      {/* Description (click to edit, AI generate button) */}
      <Section icon={<IconDesc />} label="Description"
        extra={
          !previewMode && (
            <button
              onClick={descGenerating ? () => descAbortRef.current?.abort() : handleAiDescribe}
              disabled={data.aiDescLoading && !descGenerating}
              title={data.aiDescription ? 'Rewrite with AI' : 'Generate with AI'}
              className={`ml-auto flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors
                ${descGenerating
                  ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 cursor-pointer'
                  : 'bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 hover:bg-violet-100 dark:hover:bg-violet-900/30 cursor-pointer'
                }
                disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {descGenerating ? (
                <><Loader2 size={10} className="animate-spin" /> Stop</>
              ) : (
                <><Sparkles size={10} /> {data.aiDescription ? 'Rewrite' : 'Generate'}</>
              )}
            </button>
          )
        }
      >
        {data.aiDescLoading && !descGenerating ? (
          <div className="space-y-1">
            <div className="h-2.5 rounded bg-slate-200 dark:bg-slate-700 animate-pulse w-full" />
            <div className="h-2.5 rounded bg-slate-200 dark:bg-slate-700 animate-pulse w-3/4" />
          </div>
        ) : editingDesc ? (
          <textarea
            ref={descRef}
            value={descValue}
            onChange={(e) => { setDescValue(e.target.value); e.target.style.height = '0'; e.target.style.height = e.target.scrollHeight + 'px' }}
            onBlur={saveDesc}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveDesc() }
              if (e.key === 'Escape') { setDescValue(data.aiDescription || ''); setEditingDesc(false) }
            }}
            className="w-full px-2 py-1 rounded text-[10px] font-mono italic bg-transparent outline-none resize-none overflow-hidden
              border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400
              focus:border-blue-400 dark:focus:border-blue-500"
          />
        ) : (
          <p
            onClick={() => { if (!previewMode) setEditingDesc(true) }}
            className={`text-[10px] leading-tight italic whitespace-pre-wrap break-all transition-colors
              ${!previewMode ? 'cursor-pointer' : ''}
              ${data.aiDescription
                ? 'text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                : 'text-slate-400/60 dark:text-slate-500/60 hover:text-slate-400 dark:hover:text-slate-400'
              }`}
          >
            {data.aiDescription || (previewMode ? '—' : 'Click to add description')}
          </p>
        )}
      </Section>

      {/* Object Type */}
      <Section icon={<IconDatabase />} label="Object Type">
        <ObjectTypeSelector id={id} objectType={data.objectType || 'TABLE'} previewMode={previewMode} currentLabel={data.label} objectTypes={dialectConfig.objectTypes} />
      </Section>

      {/* Dynamic Table Configuration (only when objectType is DYNAMIC_TABLE) */}
      {(data.objectType === 'DYNAMIC_TABLE') && (
        <Section icon={<IconDatabase />} label="Dynamic Table Config">
          <div className="space-y-2">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium block mb-0.5">Target Lag</span>
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{data.targetLag || '(not set)'}</span>
              ) : (
                <input
                  value={data.targetLag || ''}
                  onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { targetLag: e.target.value } }))}
                  placeholder="e.g. DOWNSTREAM or 1 HOUR"
                  className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                />
              )}
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium block mb-0.5">Warehouse</span>
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{data.warehouse || '(not set)'}</span>
              ) : (
                <input
                  value={data.warehouse || ''}
                  onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { warehouse: e.target.value } }))}
                  placeholder="e.g. COMPUTE_WH"
                  className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                />
              )}
            </div>
          </div>
        </Section>
      )}

      {/* MERGE Statement Configuration (only when objectType is MERGE) */}
      {(data.objectType === 'MERGE') && (
        <Section icon={<IconMerge />} label="Merge Configuration">
          <div className="space-y-2">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium block mb-0.5">Match Condition (ON)</span>
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{data.mergeConfig?.matchCondition || '(not set)'}</span>
              ) : (
                <input
                  value={data.mergeConfig?.matchCondition || ''}
                  onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { mergeConfig: { ...(data.mergeConfig || {}), matchCondition: e.target.value } } }))}
                  placeholder="e.g. target.id = source.id"
                  className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                />
              )}
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium block mb-0.5">When Matched</span>
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{data.mergeConfig?.whenMatched || '(not set)'}</span>
              ) : (
                <textarea
                  value={data.mergeConfig?.whenMatched || ''}
                  onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { mergeConfig: { ...(data.mergeConfig || {}), whenMatched: e.target.value } } }))}
                  placeholder="UPDATE SET col1 = source.col1, col2 = source.col2"
                  rows={2}
                  className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none resize-y
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                />
              )}
            </div>
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-500 font-medium block mb-0.5">When Not Matched</span>
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{data.mergeConfig?.whenNotMatched || '(not set)'}</span>
              ) : (
                <textarea
                  value={data.mergeConfig?.whenNotMatched || ''}
                  onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { mergeConfig: { ...(data.mergeConfig || {}), whenNotMatched: e.target.value } } }))}
                  placeholder="INSERT (col1, col2) VALUES (source.col1, source.col2)"
                  rows={2}
                  className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none resize-y
                    border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                    focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
                />
              )}
            </div>
          </div>
        </Section>
      )}

      {/* TRUNCATE Statement Configuration (only when objectType is TRUNCATE) */}
      {(data.objectType === 'TRUNCATE') && (
        <Section icon={<IconTruncate />} label="Truncate Configuration">
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              {previewMode ? (
                <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                  {data.truncateConfig?.ifExists ? 'IF EXISTS enabled' : 'IF EXISTS disabled'}
                </span>
              ) : (
                <>
                  <input
                    type="checkbox"
                    checked={data.truncateConfig?.ifExists || false}
                    onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { truncateConfig: { ...(data.truncateConfig || {}), ifExists: e.target.checked } } }))}
                    className="rounded border-slate-300 dark:border-slate-600 text-rose-500 focus:ring-rose-400"
                  />
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">IF EXISTS</span>
                </>
              )}
            </label>
          </div>
        </Section>
      )}

      {/* CTE Name (only for CTE nodes) */}
      {data.subtype === 'cte' && (
        <Section icon={<IconTag />} label="CTE Name">
          <InlineTextEditor
            id={id} field="cteName" value={data.cteName || ''} previewMode={previewMode}
            pillClass="bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300"
          />
        </Section>
      )}

      {/* Subquery Of (assign this node as an inline subquery of another node) */}
      {data.nodeType === 'table' && (
        <Section icon={<IconLink />} label="Subquery Of">
          {previewMode ? (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {data.subqueryOf ? (nodes.find((n) => n.id === data.subqueryOf)?.data?.label || data.subqueryOf) : '(none)'}
            </span>
          ) : (
            <select
              value={data.subqueryOf || ''}
              onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { subqueryOf: e.target.value } }))}
              className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
            >
              <option value="">(none — top-level statement)</option>
              {nodes.filter((n) => n.id !== id && n.data?.nodeType === 'table').map((n) => (
                <option key={n.id} value={n.id}>{n.data?.label || n.id}</option>
              ))}
            </select>
          )}
        </Section>
      )}

      {/* Source Table (only for contribution nodes) */}
      {data.subtype === 'contribution' && (
        <Section icon={<IconTable />} label="Source Table">
          <InlineTextEditor
            id={id} field="sourceTable" value={data.sourceTable || ''} previewMode={previewMode}
            pillClass="bg-teal-50 dark:bg-teal-900/20 text-teal-700 dark:text-teal-300"
          />
        </Section>
      )}

      {/* Columns (user-defined, for source nodes) */}
      {(columns.length > 0 || !previewMode) && (
        <Section icon={<IconColumns />} label={`Columns (${columns.length})`}>
            <ColumnListEditor id={id} columns={columns} columnTypes={data.columnTypes} columnConstraints={data.columnConstraints} fkReferences={data.fkReferences} qualityChecks={data.qualityChecks} columnComments={data.columnComments} previewMode={previewMode} dataTypes={dialectConfig.dataTypes} />
        </Section>
      )}

      {/* Available Columns (inherited from upstream — shown when node has incoming edges) */}
      {(availableColumns.length > 0 || selectedColumns.length > 0) && (
        <Section icon={<IconColumns />} label="Select Columns">
          <ColumnSelectionManager
            id={id}
            availableColumns={availableColumns}
            selectedColumns={selectedColumns}
            availableColumnTypes={data.availableColumnTypes}
            previewMode={previewMode}
          />
        </Section>
      )}

      {/* Expressions (editable computed columns) */}
      {(expressions.length > 0 || !previewMode) && (
        <Section icon={<IconExpression />} label="Expressions">
            <ExpressionListEditor id={id} expressions={expressions} columns={columns} availableColumns={availableColumns} previewMode={previewMode} sqlFunctions={dialectConfig.functions} />
        </Section>
      )}

      {/* WHERE */}
      {(where || !previewMode) && (
        <Section icon={<IconFilter />} label="Where">
          <MultilineTextEditor
            id={id} field="where" value={where} previewMode={previewMode}
            pillClass="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
          />
        </Section>
      )}

      {/* Upstream Joins (interactive — from edges) */}
      <Section icon={<IconJoin />} label="Source & Joins">
            <UpstreamJoinsEditor nodeId={id} previewMode={previewMode} joinTypes={dialectConfig.joinTypes} setOperations={dialectConfig.setOperations} />
      </Section>

      {/* GROUP BY */}
      {(groupBy.length > 0 || !previewMode) && (
        <Section icon={<IconGroup />} label="Group By">
          <GroupByEditor id={id} groupBy={groupBy} availableColumns={availableColumns} columns={columns} previewMode={previewMode} />
        </Section>
      )}

      {/* HAVING */}
      {(having || !previewMode) && groupBy.length > 0 && (
        <Section icon={<IconFilter />} label="Having">
          <MultilineTextEditor
            id={id} field="having" value={having} previewMode={previewMode}
            pillClass="bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300"
          />
        </Section>
      )}

      {/* ORDER BY */}
      {(orderBy.length > 0 || !previewMode) && (
        <Section icon={<IconSort />} label="Order By">
          <OrderByEditor id={id} orderBy={orderBy} availableColumns={availableColumns} columns={columns} previewMode={previewMode} />
        </Section>
      )}

      {/* LIMIT */}
      {(limit != null || !previewMode) && (
        <Section icon={<IconLimit />} label="Limit">
          <LimitEditor id={id} limit={limit} previewMode={previewMode} />
        </Section>
      )}

      {/* DISTINCT */}
      {(!previewMode || distinct) && (
        <Section icon={<IconDistinct />} label="Distinct">
          <DistinctToggle id={id} distinct={distinct} previewMode={previewMode} />
        </Section>
      )}

      {/* ── OPTIONAL SQL FIELDS ── */}
      {((data.visibleFields || []).includes('schema') || (data.schema && data.schema !== '')) && (
        <Section icon={<IconDatabase />} label="Schema"
          extra={<RemoveFieldButton id={id} fieldKey="schema" />}>
          <InlineTextEditor
            id={id} field="schema" value={data.schema} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            onValidate={(v) => validateNameField('schema', v)}
          />
        </Section>
      )}

      {((data.visibleFields || []).includes('database') || (data.database && data.database !== '')) && (
        <Section icon={<IconDatabase />} label="Database"
          extra={<RemoveFieldButton id={id} fieldKey="database" />}>
          <InlineTextEditor
            id={id} field="database" value={data.database} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            onValidate={(v) => validateNameField('database', v)}
          />
        </Section>
      )}

      {showAlias && (
        <Section icon={<IconTag />} label="Alias"
          extra={<RemoveFieldButton id={id} fieldKey="alias" />}>
          <InlineTextEditor
            id={id} field="alias" value={data.alias} previewMode={previewMode}
            pillClass="bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300"
            placeholder={aliasPlaceholder}
            onValidate={(v) => validateNameField('alias', v)}
          />
        </Section>
      )}

      {/* Comment */}
      {((data.visibleFields || []).includes('comment') || (data.comment && data.comment !== '')) && (
        <Section icon={<IconDesc />} label="Comment"
          extra={<RemoveFieldButton id={id} fieldKey="comment" />}>
          {previewMode ? (
            <span className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{data.comment || '(none)'}</span>
          ) : (
            <textarea
              value={data.comment || ''}
              onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { comment: e.target.value } }))}
              placeholder="Table comment..."
              rows={2}
              className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none resize-y
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
            />
          )}
        </Section>
      )}

      {/* Cluster By */}
      {((data.visibleFields || []).includes('cluster_by') || (data.cluster_by && data.cluster_by !== '')) && (
        <Section icon={<IconSort />} label="Cluster By"
          extra={<RemoveFieldButton id={id} fieldKey="cluster_by" />}>
          <InlineTextEditor
            id={id} field="cluster_by" value={data.cluster_by} previewMode={previewMode}
            pillClass="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
            placeholder="col1, col2"
          />
        </Section>
      )}

      {/* Copy Grants */}
      {((data.visibleFields || []).includes('copy_grants') || data.copy_grants === true) && (
        <Section icon={<IconGear />} label="Copy Grants"
          extra={<RemoveFieldButton id={id} fieldKey="copy_grants" />}>
          <label className={`flex items-center gap-2 text-[11px] ${previewMode ? '' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={data.copy_grants === true}
              onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { copy_grants: e.target.checked } }))}
              disabled={previewMode}
              className="rounded border-slate-300 dark:border-slate-600 text-blue-500 w-3.5 h-3.5"
            />
            <span className="text-slate-600 dark:text-slate-400">
              {data.copy_grants ? 'Enabled' : 'Disabled'}
            </span>
          </label>
        </Section>
      )}

      {/* Tags */}
      {((data.visibleFields || []).includes('tags') || (data.tags && data.tags !== '' && data.tags !== '{}')) && (
        <Section icon={<IconTag />} label="Tags"
          extra={<RemoveFieldButton id={id} fieldKey="tags" />}>
          {previewMode ? (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{data.tags || '(none)'}</span>
          ) : (
            <input
              value={data.tags || ''}
              onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { tags: e.target.value } }))}
              placeholder="key='value', key2='value2'"
              className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
            />
          )}
          <p className="text-[9px] text-slate-500 dark:text-slate-500 mt-0.5">
            Format: key='value', key2='value2'
          </p>
        </Section>
      )}

      {/* Tablespace (PostgreSQL) */}
      {((data.visibleFields || []).includes('tablespace') || (data.tablespace && data.tablespace !== '')) && (
        <Section icon={<IconDatabase />} label="Tablespace"
          extra={<RemoveFieldButton id={id} fieldKey="tablespace" />}>
          <InlineTextEditor
            id={id} field="tablespace" value={data.tablespace} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            placeholder="pg_default"
          />
        </Section>
      )}

      {/* Inherits (PostgreSQL) */}
      {((data.visibleFields || []).includes('inherits') || (data.inherits && data.inherits !== '')) && (
        <Section icon={<IconGear />} label="Inherits"
          extra={<RemoveFieldButton id={id} fieldKey="inherits" />}>
          <InlineTextEditor
            id={id} field="inherits" value={data.inherits} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            placeholder="parent_table"
          />
        </Section>
      )}

      {/* Engine (MySQL) */}
      {((data.visibleFields || []).includes('engine') || (data.engine && data.engine !== '')) && (
        <Section icon={<IconGear />} label="Engine"
          extra={<RemoveFieldButton id={id} fieldKey="engine" />}>
          <InlineTextEditor
            id={id} field="engine" value={data.engine} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            placeholder="InnoDB"
          />
        </Section>
      )}

      {/* Character Set (MySQL) */}
      {((data.visibleFields || []).includes('charset') || (data.charset && data.charset !== '')) && (
        <Section icon={<IconGear />} label="Character Set"
          extra={<RemoveFieldButton id={id} fieldKey="charset" />}>
          <InlineTextEditor
            id={id} field="charset" value={data.charset} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            placeholder="utf8mb4"
          />
        </Section>
      )}

      {/* Collation (MySQL) */}
      {((data.visibleFields || []).includes('collation') || (data.collation && data.collation !== '')) && (
        <Section icon={<IconGear />} label="Collation"
          extra={<RemoveFieldButton id={id} fieldKey="collation" />}>
          <InlineTextEditor
            id={id} field="collation" value={data.collation} previewMode={previewMode}
            pillClass="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            placeholder="utf8mb4_unicode_ci"
          />
        </Section>
      )}

      {/* Partition By (BigQuery) */}
      {((data.visibleFields || []).includes('partition_by') || (data.partition_by && data.partition_by !== '')) && (
        <Section icon={<IconSort />} label="Partition By"
          extra={<RemoveFieldButton id={id} fieldKey="partition_by" />}>
          <InlineTextEditor
            id={id} field="partition_by" value={data.partition_by} previewMode={previewMode}
            pillClass="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300"
            placeholder="DATE(created_at)"
          />
        </Section>
      )}

      {/* Options (BigQuery) */}
      {((data.visibleFields || []).includes('options') || (data.options && data.options !== '')) && (
        <Section icon={<IconGear />} label="Options"
          extra={<RemoveFieldButton id={id} fieldKey="options" />}>
          {previewMode ? (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-400">{data.options || '(none)'}</span>
          ) : (
            <input
              value={data.options || ''}
              onChange={(e) => dispatch(updateNodeData({ nodeId: id, data: { options: e.target.value } }))}
              placeholder="description='...', expiration_timestamp=..."
              className="w-full px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
                border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
                focus:border-blue-400 dark:focus:border-blue-500 transition-colors"
            />
          )}
        </Section>
      )}

      {/* Connection — disabled until board-level connection management is implemented */}
      {dialectConfig.connection && (() => {
        const ConnIcon = dialectConfig.icon
        return (
          <Section icon={<ConnIcon className="w-3.5 h-3.5" />} label={dialectConfig.connection.label}>
            <div className="opacity-50 pointer-events-none">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={data.snowflakeRef || ''}
                  disabled
                  placeholder={dialectConfig.connection.placeholder}
                  className="flex-1 min-w-0 text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:opacity-50"
                />
                <button
                  disabled
                  title="Coming soon — fetch columns"
                  className="shrink-0 text-[10px] font-medium px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                >
                  {dialectConfig.connection.fetchLabel}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-500 mt-1">
                {dialectConfig.connection.hint}
              </p>
            </div>
          </Section>
        )
      })()}

          <AddSqlFieldButton id={id} visibleFields={data.visibleFields} data={data} optionalFields={dialectConfig.optionalFields} />
    </>
  )
}
