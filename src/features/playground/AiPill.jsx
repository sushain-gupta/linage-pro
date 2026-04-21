import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { PenLine, Sparkles, Square } from 'lucide-react'
import { useSelector, useDispatch } from 'react-redux'
import toast from 'react-hot-toast'
import {
  selectNodes,
  selectEdges,
  updateMultipleNodesData,
} from '../../store/playgroundSlice'
import { AIRFLOW_MODEL, DEFAULT_MODEL, MAX_DESCRIBE_NODES } from '../../utils/aiConstants'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { API_BASE } from '../../services/api'

export default function AiPill({ aiOpen, panelWidth, onToggleAi, sql, boardType, inspectorOffset = 0 }) {
  const [descLoading, setDescLoading] = useState(false)
  const abortRef = useRef(null)
  const dispatch = useDispatch()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)

  const handleDescribe = useCallback(async () => {
    if (nodes.length === 0) return

    // Only describe nodes that don't already have a description
    const needsDesc = nodes.filter((n) => !n.data?.aiDescription)
    if (needsDesc.length === 0) {
      toast('All nodes already have descriptions')
      return
    }
    if (needsDesc.length > MAX_DESCRIBE_NODES) {
      toast.error(`Too many nodes (${needsDesc.length}). Maximum is ${MAX_DESCRIBE_NODES}.`)
      return
    }

    const controller = new AbortController()
    abortRef.current = controller

    setDescLoading(true)
    // Only show loaders on nodes that need descriptions
    const loadingUpdates = {}
    needsDesc.forEach((n) => { loadingUpdates[n.id] = { aiDescLoading: true } })
    dispatch(updateMultipleNodesData(loadingUpdates))

    const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]))
    const nodeList = needsDesc.map((n) => {
      const d = n.data || {}
      const upstream = edges.filter((e) => e.target === n.id).map((e) => {
        const src = nodeMap[e.source]
        return { label: src?.data?.label || e.source, joinType: e.data?.joinType || '' }
      })
      const downstream = edges.filter((e) => e.source === n.id).map((e) => nodeMap[e.target]?.data?.label || e.target)
      return {
        id: n.id,
        label: d.label || n.id,
        type: d.nodeType || 'table',
        objectType: d.objectType || '',
        alias: d.alias || '',
        columns: (d.availableColumns || d.columns || []).slice(0, 30),
        selectedColumns: (d.selectedColumns || []).slice(0, 30),
        expressions: (d.expressions || []).slice(0, 15),
        where: d.where || '',
        groupBy: (d.groupBy || []).slice(0, 15),
        upstream,
        downstream: downstream.slice(0, 10),
      }
    })

    let fullText = ''
    try {
      await fetchEventSource(`${API_BASE}/ai/describe-nodes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: boardType === 'airflow' ? '' : (sql || ''), nodes: nodeList, model: boardType === 'airflow' ? AIRFLOW_MODEL : DEFAULT_MODEL, boardType: boardType || '' }),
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

      // Parse accumulated JSON (strip code fences if present)
      let cleaned = fullText.trim()
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.split('\n').slice(1).join('\n').replace(/```\s*$/, '').trim()
      }
      const descriptions = JSON.parse(cleaned)
      if (descriptions && Object.keys(descriptions).length > 0) {
        const updates = {}
        for (const [nodeId, desc] of Object.entries(descriptions)) {
          updates[nodeId] = { aiDescription: desc, aiDescLoading: false }
        }
        dispatch(updateMultipleNodesData(updates))
      }
    } catch (e) {
      if (e.name === 'AbortError') {
        const updates = {}
        needsDesc.forEach((n) => { updates[n.id] = { aiDescLoading: false } })
        dispatch(updateMultipleNodesData(updates))
      }
    } finally {
      abortRef.current = null
      setDescLoading(false)
    }
  }, [nodes, sql, dispatch])

  const handleStop = useCallback(() => {
    if (abortRef.current) abortRef.current.abort()
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0, right: (aiOpen ? panelWidth + 8 : 24) + inspectorOffset }}
      transition={{ duration: 0.3, right: { type: 'spring', damping: 25, stiffness: 300 } }}
      data-tour="ai-pill"
      className="fixed z-40 flex flex-col gap-1 items-center"
      style={{ top: 72 }}
    >
      {/* Describe button / Stop button */}
      <AnimatePresence mode="wait">
        {descLoading ? (
          <motion.button
            key="stop"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={handleStop}
            title="Stop Generating"
            className="p-2.5 rounded-xl cursor-pointer
              dark:bg-red-500/20 bg-red-50
              border dark:border-red-500/30 border-red-200
              dark:text-red-400 text-red-600
              hover:dark:bg-red-500/30 hover:bg-red-100
              shadow-lg backdrop-blur-xl transition-colors"
          >
            <Square size={16} fill="currentColor" />
          </motion.button>
        ) : (
          <motion.button
            key="describe"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={handleDescribe}
            title="Describe All Nodes"
            disabled={nodes.length === 0}
            className={`p-2.5 rounded-xl group relative
              dark:bg-slate-800/90 bg-white/90
              border dark:border-slate-700/60 border-slate-200/80
              shadow-lg backdrop-blur-xl transition-colors
              ${nodes.length === 0
                ? 'opacity-30 cursor-not-allowed'
                : 'cursor-pointer hover:dark:bg-violet-500/20 hover:bg-violet-50 dark:text-slate-400 text-slate-500 hover:dark:text-violet-400 hover:text-violet-600'
              }`}
          >
            <PenLine size={16} />
            <span className="absolute right-full mr-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px]
              dark:bg-slate-700 bg-slate-800 text-white whitespace-nowrap
              opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
              Describe All Nodes
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* AI Chat toggle */}
      <motion.button
        onClick={onToggleAi}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        title={aiOpen ? 'Close AI Panel' : 'Open AI Panel'}
        className={`p-2.5 rounded-xl cursor-pointer group relative
          dark:bg-slate-800/90 bg-white/90
          border dark:border-slate-700/60 border-slate-200/80
          shadow-lg backdrop-blur-xl transition-colors
          ${aiOpen
            ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600 dark:border-brand-500/30 border-brand-200'
            : 'dark:text-slate-400 text-slate-500 hover:dark:text-brand-400 hover:text-brand-600 hover:dark:bg-brand-500/20 hover:bg-brand-50'
          }`}
      >
        <Sparkles size={16} />
        <span className="absolute right-full mr-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px]
          dark:bg-slate-700 bg-slate-800 text-white whitespace-nowrap
          opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity">
          {aiOpen ? 'Close AI' : 'AI Assistant'}
        </span>
      </motion.button>
    </motion.div>
  )
}
