import { useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { Upload, X, FileText, Download, Loader2, Sparkles } from 'lucide-react'
import { useReactFlow } from 'reactflow'
import { parseCsv } from '../../../../utils/csvParser'
import { autoLayout, layoutEdgeHandles } from '../../../../utils/autoLayout'
import { useDispatch } from 'react-redux'
import { replaceGraph, setLastSql, setLastLineage } from '../../../../store/playgroundSlice'
import toast from 'react-hot-toast'
import ConfirmModal from '../../../../components/ConfirmModal'

import { validateFileUpload, containsSecrets, validateCodeLength } from '../../../../utils/aiConstants'
import { getDialectConfig, isSqlDialect } from '../../../../config/sqlDialects'
import { applyFix } from '../../../../store/thunks/aiThunks'
import { parseCode, uploadFile } from '../../../../store/thunks/parserThunks'

export default function ImportModal({ format, onClose, boardType = 'snowflake' }) {
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState(null)
  const [brokenDag, setBrokenDag] = useState(null)
  const [loading, setLoading] = useState(false)
  const [fixing, setFixing] = useState(false)
  const [fixStatus, setFixStatus] = useState('')
  const [secretWarning, setSecretWarning] = useState(null) // { types, onConfirm }
  const [pasteMode, setPasteMode] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const fileInputRef = useRef(null)
  const fixAbortRef = useRef(null)
  const dispatch = useDispatch()
  const reactFlowInstance = useReactFlow()

  // After import, pan to the start node (or leftmost node as fallback)
  const focusStartNode = useCallback((nodes) => {
    if (nodes.length === 0) return
    const start = nodes.find((n) => n.data?.positionTag === 'start')
      || nodes.reduce((left, n) => (n.position.x < left.position.x ? n : left), nodes[0])
    setTimeout(() => {
      reactFlowInstance.setCenter(
        start.position.x + 144, // half NODE_WIDTH to center on the node
        start.position.y + 50,
        { zoom: 0.85, duration: 400 }
      )
    }, 60)
  }, [reactFlowInstance])

  const isCsv = format === 'csv'
  const isSql = format === 'sql'
  const isAirflow = format === 'airflow'
  const accept = isAirflow ? '.py' : isSql ? '.sql' : isCsv ? '.csv' : '.json'
  const label = isAirflow ? 'Airflow DAG' : isSql ? 'SQL' : isCsv ? 'CSV' : 'JSON'

  const processJsonData = useCallback(
    (data) => {
      if (!data.nodes || !data.edges) {
        setError('Response must contain "nodes" and "edges" arrays')
        return
      }
      const nodes = data.nodes.map((n) => ({
        id: n.id,
        type: 'custom',
        position: n.position || { x: 0, y: 0 },
        data: {
          label: n.label || n.data?.label || n.id,
          color: n.color || n.data?.color || '#64748b',
          nodeType: n.type || n.data?.nodeType || 'table',
          objectType: n.data?.objectType || 'TABLE',
          columns: n.data?.columns || [],
          availableColumns: n.data?.availableColumns || [],
          selectedColumns: n.data?.selectedColumns || [],
          groupBy: n.data?.groupBy || [],
          where: n.data?.where || null,
          having: n.data?.having || '',
          orderBy: n.data?.orderBy || [],
          limit: n.data?.limit ?? null,
          distinct: n.data?.distinct || false,
          columnTypes: n.data?.columnTypes || {},
          targetLag: n.data?.targetLag || '',
          warehouse: n.data?.warehouse || '',
          mergeConfig: n.data?.mergeConfig || null,
          subqueryOf: n.data?.subqueryOf || '',
          snowflakeRef: n.data?.snowflakeRef || '',
          joins: n.data?.joins || [],
          joinConditions: n.data?.joinConditions || [],
          expressions: n.data?.expressions || [],
          subtype: n.data?.subtype || null,
          cteName: n.data?.cteName || null,
          sourceTable: n.data?.sourceTable || null,
          alias: n.data?.alias || null,
          database: n.data?.database || null,
          schema: n.data?.schema || null,
          visibleFields: n.data?.visibleFields || [],
          aiDescription: n.data?.aiDescription || '',
          // Airflow-specific fields
          operatorType: n.data?.operatorType || null,
          params: n.data?.params || null,
          triggerRule: n.data?.triggerRule || null,
          pool: n.data?.pool || null,
          retries: n.data?.retries ?? null,
          taskGroup: n.data?.taskGroup || null,
          varName: n.data?.varName || null,
          executionTimeout: n.data?.executionTimeout || null,
        },
      }))
      const edges = data.edges.map((e, i) => ({
        id: e.id || `e-${e.source}-${e.target}-${i}`,
        source: e.source,
        target: e.target,
        type: e.type || 'default',
        style: { strokeWidth: 2 },
        data: {
          dotted: e.data?.dotted || e.dotted || false,
          type: e.data?.type || e.type || 'default',
          joinType: e.data?.joinType || '',
          joinConditions: e.data?.joinConditions || [],
          showAnnotation: e.data?.showAnnotation || false,
          setOperation: e.data?.setOperation || '',
        },
      }))
      if (nodes.length === 0) {
        setError('No valid nodes found')
        return
      }

      // Position-aware coloring: start = green, end = red, orphan = amber
      if (nodes.length > 1 && nodes.some((n) => n.data.nodeType === 'airflow')) {
        const targets = new Set(edges.map((e) => e.target))
        const sources = new Set(edges.map((e) => e.source))
        for (const n of nodes) {
          if (n.data.nodeType !== 'airflow') continue
          const isRoot = !targets.has(n.id)
          const isLeaf = !sources.has(n.id)
          if (isRoot && isLeaf) {
            n.data.color = '#f59e0b' // amber-500 (orphan — no edges)
            n.data.positionTag = 'orphan'
            n.data.isOrphan = true
          } else if (isRoot && !isLeaf) {
            n.data.color = '#22c55e' // green-500 (start)
            n.data.positionTag = 'start'
          } else if (isLeaf && !isRoot) {
            n.data.color = '#ef4444' // red-500 (end)
            n.data.positionTag = 'end'
          }
        }
      }

      // Mark incoming edges as dotted when target node has a non-default trigger rule
      const nodeMap = new Map(nodes.map((n) => [n.id, n]))
      for (const e of edges) {
        const target = nodeMap.get(e.target)
        const tr = target?.data?.triggerRule || ''
        if (tr && !tr.toLowerCase().includes('all_success')) {
          e.data = { ...e.data, dotted: true }
        }
      }

      const hasPositions = nodes.some((n) => n.position.x !== 0 || n.position.y !== 0)
      const finalNodes = hasPositions ? nodes : autoLayout(nodes, edges, 'LR', isAirflow ? { align: 'UL' } : {})
      const finalEdges = hasPositions ? edges : layoutEdgeHandles(edges, 'LR')
      dispatch(replaceGraph({ nodes: finalNodes, edges: finalEdges }))
      focusStartNode(finalNodes)
      onClose()
    },
    [dispatch, onClose, focusStartNode, isAirflow]
  )

  // Upload SQL/Airflow file to backend (extracted so secret-confirm modal can call it)
  const doUpload = useCallback(async (rawText, file) => {
    setLoading(true)
    setError(null)
    setBrokenDag(null)
    try {
      const formData = new FormData()
      formData.append('file', new File([rawText], file.name, { type: file.type }))
      const endpoint = isAirflow ? '/upload-airflow' : `/upload-sql?dialect=${getDialectConfig(boardType).sqlDialect}`
      const data = await dispatch(uploadFile({ formData, endpoint })).unwrap()
      if (data.error) throw new Error(data.error)
      dispatch(setLastSql(rawText))
      dispatch(setLastLineage(data))
      processJsonData(data)
    } catch (err) {
      const msg = err?.message || err?.payload?.message || 'Upload failed'
      if (msg === 'NETWORK_ERROR' || msg.includes('Unable to reach')) {
        setError('Server is not reachable — please make sure the backend is running')
      } else {
        setError(msg)
        if (isAirflow || isSql) {
          setBrokenDag({ code: rawText, error: msg, filename: file.name })
        }
      }
    } finally {
      setLoading(false)
    }
  }, [isAirflow, isSql, dispatch, processJsonData, boardType])

  // Submit pasted SQL text directly to the backend parser
  const handlePasteSubmit = useCallback(async () => {
    const text = pasteText.trim()
    if (!text) return
    // Check for secrets
    const secrets = containsSecrets(text)
    if (secrets.found) {
      setSecretWarning({
        types: secrets.types,
        onConfirm: () => {
          setSecretWarning(null)
          doUpload(text, new File([text], 'pasted.sql', { type: 'text/sql' }))
        },
      })
      return
    }
    await doUpload(text, new File([text], 'pasted.sql', { type: 'text/sql' }))
  }, [pasteText, doUpload])

  const processFile = useCallback(
    async (file) => {
      setError(null)
      setBrokenDag(null)

      // Validate file size and type before reading
      const fileErr = validateFileUpload(file, [accept])
      if (fileErr) { toast.error(fileErr); return }

      if (isSql || isAirflow) {
        const rawText = await file.text()

        // Warn if file contains secrets/tokens
        const secrets = containsSecrets(rawText)
        if (secrets.found) {
          setSecretWarning({
            types: secrets.types,
            onConfirm: () => {
              setSecretWarning(null)
              doUpload(rawText, file)
            },
          })
          return
        }
        await doUpload(rawText, file)
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          if (isCsv) {
            const { nodes, edges, hasPositions } = parseCsv(e.target.result)
            if (nodes.length === 0) {
              setError('No valid data found in CSV')
              return
            }
      const finalNodes = hasPositions ? nodes : autoLayout(nodes, edges, 'LR', isAirflow ? { align: 'UL' } : {})
            const finalEdges = hasPositions ? edges : layoutEdgeHandles(edges, 'LR')
            dispatch(replaceGraph({ nodes: finalNodes, edges: finalEdges }))
            focusStartNode(finalNodes)
          } else {
            const data = JSON.parse(e.target.result)
            processJsonData(data)
            return
          }
          onClose()
        } catch (err) {
          setError(err.message)
        }
      }
      reader.readAsText(file)
    },
    [isCsv, isSql, isAirflow, accept, dispatch, onClose, processJsonData, focusStartNode]
  )

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault()
      setDragOver(false)
      const file = e.dataTransfer.files?.[0]
      if (file && file.name.endsWith(accept)) {
        processFile(file)
      } else {
        setError(`Please upload a ${accept} file`)
      }
    },
    [processFile, accept]
  )

  const handleFileChange = useCallback(
    (e) => {
      const file = e.target.files?.[0]
      if (file) processFile(file)
    },
    [processFile]
  )

  const handleFixWithAi = async () => {
    if (!brokenDag) return

    // Validate code length before sending to AI
    const codeErr = validateCodeLength(brokenDag.code)
    if (codeErr) { toast.error(codeErr); return }

    setFixing(true)
    setFixStatus('AI is analyzing your script...')
    setError(null)

    const abort = new AbortController()
    fixAbortRef.current = abort
    const fixFormat = isSql ? 'sql' : 'airflow'

    try {
      // Step 1: Call /apply-fix to get fixed code
      const fixData = await dispatch(applyFix({
        code: brokenDag.code,
        error: brokenDag.error,
        filename: brokenDag.filename,
        model: 'qwen2.5-coder:14b',
        format: fixFormat,
      })).unwrap()

      if (abort.signal.aborted) return
      if (!fixData.fixed_code) {
        throw new Error(fixData.error || 'AI could not fix the script')
      }

      // Step 2: Parse the fixed code into lineage
      setFixStatus('Generating lineage...')
      const lineageData = await dispatch(parseCode({
        code: fixData.fixed_code,
        format: fixFormat,
        dialect: getDialectConfig(boardType).sqlDialect,
      })).unwrap()

      if (abort.signal.aborted) return
      if (lineageData.error) throw new Error(lineageData.error)

      // Step 3: Import the fixed lineage
      dispatch(setLastSql(fixData.fixed_code))
      dispatch(setLastLineage(lineageData))
      processJsonData(lineageData)
    } catch (err) {
      if (abort.signal.aborted) return
      const msg = err?.message || err?.payload?.message || 'Fix failed'
      setError(msg)
      setFixing(false)
      setFixStatus('')
    } finally {
      fixAbortRef.current = null
    }
  }

  return (
  <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center
        bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md mx-4 rounded-2xl
          dark:bg-slate-800 bg-white
          border dark:border-slate-700 border-slate-200
          shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b dark:border-slate-700 border-slate-200">
            <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800">
              Import {label}
            </h3>
            <button
              onClick={onClose}
              className="p-1 rounded-lg dark:text-slate-400 text-slate-500
                hover:dark:bg-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          {/* File / Paste tab toggle (SQL only) */}
          {isSql && (
            <div className="flex px-5 pt-3 gap-1">
              {[
                { key: false, label: 'Upload File' },
                { key: true, label: 'Paste SQL' },
              ].map((tab) => (
                <button
                  key={String(tab.key)}
                  onClick={() => { setPasteMode(tab.key); setError(null); setBrokenDag(null) }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer
                    ${pasteMode === tab.key
                      ? 'dark:bg-brand-500/20 bg-brand-50 dark:text-brand-400 text-brand-600'
                      : 'dark:text-slate-400 text-slate-500 hover:dark:bg-slate-700/50 hover:bg-slate-100'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Drop zone */}
          <div className="p-5">
            {isSql && pasteMode ? (
              <>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="Paste your SQL here...&#10;&#10;CREATE TABLE orders (...)&#10;SELECT * FROM orders WHERE ..."
                  className="w-full h-48 px-3 py-2.5 rounded-xl text-xs font-mono resize-none
                    dark:bg-slate-900/60 bg-slate-50
                    dark:text-slate-300 text-slate-700
                    border dark:border-slate-700 border-slate-200
                    focus:outline-none focus:ring-2 focus:dark:ring-brand-500/50 focus:ring-brand-500/30
                    placeholder:dark:text-slate-600 placeholder:text-slate-400"
                />
                <button
                  onClick={handlePasteSubmit}
                  disabled={!pasteText.trim() || loading}
                  className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl
                    text-xs font-medium transition-colors
                    dark:bg-brand-500/20 bg-brand-50 dark:text-brand-400 text-brand-600
                    hover:dark:bg-brand-500/30 hover:bg-brand-100
                    disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Parsing SQL...
                    </>
                  ) : (
                    <>
                      <Upload size={14} />
                      Parse &amp; Import
                    </>
                  )}
                </button>
              </>
            ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => !loading && fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center py-10 px-4 rounded-xl
                border-2 border-dashed transition-all duration-200
                ${loading ? 'cursor-wait' : 'cursor-pointer'}
                ${dragOver
                  ? 'dark:border-brand-400 border-brand-500 dark:bg-brand-500/5 bg-brand-50'
                  : 'dark:border-slate-700 border-slate-300 hover:dark:border-slate-600 hover:border-slate-400'
                }`}
            >
              {loading ? (
                <>
                  <Loader2
                    size={28}
                    className="mb-3 dark:text-brand-400 text-brand-500 animate-spin"
                  />
                  <p className="text-sm font-medium dark:text-slate-300 text-slate-600 mb-1">
                    Processing {label} file...
                  </p>
                  <p className="text-xs dark:text-slate-500 text-slate-500">
                    Generating lineage from API
                  </p>
                </>
              ) : (
                <>
                  <Upload
                    size={28}
                    className={`mb-3 ${dragOver ? 'dark:text-brand-400 text-brand-500' : 'dark:text-slate-500 text-slate-500'
                      }`}
                  />
                  <p className="text-sm font-medium dark:text-slate-300 text-slate-600 mb-1">
                    Drop a {label} file here
                  </p>
                  <p className="text-xs dark:text-slate-500 text-slate-500">
                    or click to browse
                  </p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={accept}
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            )}

            {error && !brokenDag && (
              <p className="mt-3 text-xs text-red-500 dark:text-red-400">{error}</p>
            )}

            {brokenDag && (
              <div className="mt-3 p-3 rounded-xl border dark:border-red-500/30 border-red-200 dark:bg-red-500/5 bg-red-50">
                <p className="text-xs font-medium dark:text-red-400 text-red-600 mb-1">{isSql ? 'SQL script seems broken' : 'DAG seems broken'}</p>
                <p className="text-[11px] dark:text-red-400/70 text-red-500/80 mb-2.5 leading-relaxed">{brokenDag.error}</p>
                {fixing ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Loader2 size={13} className="animate-spin dark:text-brand-400 text-brand-600" />
                      <span className="text-[11px] font-medium dark:text-brand-400 text-brand-600">{fixStatus}</span>
                    </div>
                    <div className="h-1 rounded-full dark:bg-slate-700 bg-slate-200 overflow-hidden">
                      <div className="h-full rounded-full dark:bg-brand-500 bg-brand-500 animate-pulse"
                        style={{ width: fixStatus.includes('lineage') ? '75%' : '40%', transition: 'width 0.5s ease' }} />
                    </div>
                    <button
                      onClick={() => {
                        fixAbortRef.current?.abort()
                        setFixing(false)
                        setFixStatus('')
                      }}
                      className="text-[11px] dark:text-slate-400 text-slate-500
                        hover:dark:text-slate-300 hover:text-slate-600 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleFixWithAi}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium
                      dark:bg-brand-500/15 bg-brand-50 dark:text-brand-400 text-brand-600
                      hover:dark:bg-brand-500/25 hover:bg-brand-100 transition-colors"
                  >
                    <Sparkles size={12} />
                    Fix with AI
                  </button>
                )}
              </div>
            )}

            {/* Format guide */}
            <div className="mt-4 p-3 rounded-xl dark:bg-slate-900/50 bg-slate-50 border dark:border-slate-700/50 border-slate-200">
              <div className="flex items-center gap-2 mb-2">
                <FileText size={14} className="dark:text-slate-400 text-slate-500" />
                <span className="text-xs font-medium dark:text-slate-300 text-slate-600">
                  Expected {label} format
                </span>
              </div>
              {isAirflow ? (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
                  {`Upload a Python Airflow DAG file.

Tasks defined via operators
(PythonOperator, BashOperator,
 sensors, etc.) and dependencies
(>> / << / set_downstream) will be
parsed into a task lineage graph.

TaskFlow @task decorators and
TaskGroups are also supported.`}
                </pre>
              ) : isSql ? (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
                  {`Upload any .sql file containing
CREATE, INSERT, SELECT, or other
DDL/DML statements.

The API will parse table
dependencies and generate lineage
automatically.`}
                </pre>
              ) : isCsv ? (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
                  {`source_node,target_node,node_color
raw_data,staging,#3b82f6
staging,transform,#2a9d8f
transform,warehouse,#8b5cf6

Position columns (optional):
source_x,source_y,target_x,target_y`}
                </pre>
              ) : (
                <pre className="text-[11px] dark:text-slate-400 text-slate-500 font-mono leading-relaxed">
                  {`{
  "nodes": [
    { "id": "1", "label": "raw",
      "color": "#3b82f6",
      "position": { "x": 0, "y": 0 } }
  ],
  "edges": [
    { "id": "e1", "source": "1",
      "target": "2" }
  ]
}`}
                </pre>
              )}
            </div>

            {isCsv && (
              <a
                href="/sample-lineage.csv"
                download
                className="mt-3 flex items-center gap-1.5 text-xs dark:text-brand-400 text-brand-600
                  hover:underline"
              >
                <Download size={12} />
                Download sample CSV
              </a>
            )}
          </div>
        </motion.div>
      </motion.div>

    <ConfirmModal
      open={!!secretWarning}
      title="Sensitive Data Detected"
      message={secretWarning ? (
        <>
          This file appears to contain sensitive data
          (<span className="font-semibold dark:text-slate-300 text-slate-700">{secretWarning.types.join(', ')}</span>).
          It will be sent to the server for processing. Are you sure you want to continue?
        </>
      ) : ''}
      confirmText="Send Anyway"
      cancelText="Cancel"
      onConfirm={() => secretWarning?.onConfirm()}
      onCancel={() => setSecretWarning(null)}
    />
  </>
  )
}
