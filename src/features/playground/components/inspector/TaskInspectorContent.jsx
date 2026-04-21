import { useState, useCallback, useRef, useEffect, forwardRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import { Sparkles, CalendarDays, Flag, FileText, Clock, AlertTriangle, Link2, ExternalLink, Paperclip, Upload, Download, Trash2, Eye, Plus, X, Users } from 'lucide-react'
import { selectNodes, selectEdges, updateNodeData, onConnect, deleteEdge } from '../../../../store/playgroundSlice'
import { STATUS_OPTIONS, STATUS_COLOR_MAP, OVERDUE_COLOR, PRIORITY_OPTIONS } from '../../../../constants/statusConfig'
import Section from '../../../../components/Section'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { ResponseArea, ActionButton, CopyButton } from '../ai/SharedAiComponents'
import { buildKnowledgeContext } from '../../../../utils/knowledgeGraph'

/* ── Status Selector ── */
function StatusSelector({ id, status }) {
  const dispatch = useDispatch()
  return (
    <div className="flex flex-wrap gap-1.5">
      {STATUS_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => dispatch(updateNodeData({ nodeId: id, data: { status: opt.value } }))}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-all border
            ${opt.value === status
              ? 'border-current ring-1 ring-current/20'
              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          style={opt.value === status ? { color: opt.color, backgroundColor: `${opt.color}15` } : undefined}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

/* ── Priority Selector ── */
const PRIORITY_COLORS = {
  low: '#64748b',
  medium: '#3b82f6',
  high: '#f59e0b',
  critical: '#ef4444',
}

function PrioritySelector({ id, priority }) {
  const dispatch = useDispatch()
  const current = priority || 'medium'
  return (
    <div className="flex flex-wrap gap-1.5">
      {PRIORITY_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => dispatch(updateNodeData({ nodeId: id, data: { priority: opt.value } }))}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition-all border
            ${opt.value === current
              ? 'border-current ring-1 ring-current/20'
              : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          style={opt.value === current ? { color: PRIORITY_COLORS[opt.value], backgroundColor: `${PRIORITY_COLORS[opt.value]}15` } : undefined}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

/* ── Custom Date Input Trigger ── */
const DateInputTrigger = forwardRef(({ value, onClick, isOverdue }, ref) => (
  <button
    ref={ref}
    onClick={onClick}
    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11px] font-mono
      bg-white/60 dark:bg-white/5 outline-none border cursor-pointer
      text-slate-700 dark:text-slate-300 transition-all duration-200
      hover:bg-white dark:hover:bg-white/10
      focus:border-blue-400 dark:focus:border-blue-500 focus:ring-1 focus:ring-blue-400/30
      ${isOverdue
        ? 'border-orange-400 dark:border-orange-500'
        : 'border-slate-300 dark:border-slate-600'
      }`}
  >
    <CalendarDays size={12} className="text-slate-400 dark:text-slate-500" />
    {value || <span className="text-slate-400 dark:text-slate-500">Pick a date</span>}
  </button>
))
DateInputTrigger.displayName = 'DateInputTrigger'

/* ── Due Date Input ── */
function DueDateInput({ id, dueDate, status }) {
  const dispatch = useDispatch()

  const dateObj = dueDate ? new Date(dueDate + 'T00:00:00') : null

  const save = useCallback((date) => {
    if (date) {
      const y = date.getFullYear()
      const m = String(date.getMonth() + 1).padStart(2, '0')
      const d = String(date.getDate()).padStart(2, '0')
      dispatch(updateNodeData({ nodeId: id, data: { dueDate: `${y}-${m}-${d}` } }))
    } else {
      dispatch(updateNodeData({ nodeId: id, data: { dueDate: null } }))
    }
  }, [id, dispatch])

  const isOverdue = !!(dueDate && status !== 'completed' && new Date(dueDate) < new Date())

  return (
    <div className="flex items-center gap-2">
      <AnimatePresence mode="wait">
        <motion.div
          key="datepicker"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <DatePicker
            selected={dateObj}
            onChange={save}
            dateFormat="MMM d, yyyy"
            customInput={<DateInputTrigger isOverdue={isOverdue} />}
            popperPlacement="bottom-start"
            showPopperArrow={false}
            calendarClassName="lineage-datepicker"
          />
        </motion.div>
      </AnimatePresence>
      {dueDate && (
        <motion.button
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          onClick={() => save(null)}
          className="text-[10px] text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
          title="Clear date"
        >
          clear
        </motion.button>
      )}
      {isOverdue && (
        <motion.span
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-1 text-[10px] font-semibold"
          style={{ color: OVERDUE_COLOR }}
        >
          <AlertTriangle size={10} />
          Overdue
        </motion.span>
      )}
    </div>
  )
}

/* ── Description Editor ── */
function DescriptionEditor({ id, description }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(description || '')
  const ref = useRef(null)
  const dispatch = useDispatch()

  useEffect(() => { setVal(description || '') }, [description])
  useEffect(() => { if (editing && ref.current) { ref.current.focus() } }, [editing])

  const save = useCallback(() => {
    setEditing(false)
    dispatch(updateNodeData({ nodeId: id, data: { description: val.trim() } }))
  }, [id, val, dispatch])

  if (editing) {
    return (
      <textarea
        ref={ref}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => { if (e.key === 'Escape') { setVal(description || ''); setEditing(false) } }}
        rows={4}
        className="w-full px-2 py-1.5 rounded text-[11px] bg-transparent outline-none resize-y
          border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
          focus:border-blue-400 dark:focus:border-blue-500"
        placeholder="Add task description..."
      />
    )
  }

  return (
    <div
      className="px-2 py-1.5 rounded text-[11px] leading-relaxed whitespace-pre-wrap
        text-slate-700 dark:text-slate-300
        border border-transparent hover:border-slate-300 dark:hover:border-slate-600
        cursor-pointer transition-all min-h-[3em]"
      onClick={() => setEditing(true)}
    >
      {description || <span className="text-slate-400 dark:text-slate-500 italic">Click to add description...</span>}
    </div>
  )
}

/* ── Links Editor ── */
function LinksEditor({ id, links }) {
  const dispatch = useDispatch()
  const [adding, setAdding] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const titleRef = useRef(null)

  useEffect(() => { if (adding && titleRef.current) titleRef.current.focus() }, [adding])

  const handleAdd = useCallback(() => {
    const url = newUrl.trim()
    const title = newTitle.trim() || url
    if (!url) return
    dispatch(updateNodeData({ nodeId: id, data: { links: [...(links || []), { title, url }] } }))
    setNewTitle('')
    setNewUrl('')
    setAdding(false)
  }, [id, links, newTitle, newUrl, dispatch])

  const handleRemove = useCallback((idx) => {
    dispatch(updateNodeData({ nodeId: id, data: { links: (links || []).filter((_, i) => i !== idx) } }))
  }, [id, links, dispatch])

  return (
    <div className="space-y-1.5">
      {(links || []).map((link, idx) => (
        <div key={idx} className="flex items-center gap-1.5 group">
          <ExternalLink size={10} className="text-slate-400 shrink-0" />
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline truncate flex-1 min-w-0"
            title={link.url}
          >
            {link.title || link.url}
          </a>
          <button
            onClick={() => handleRemove(idx)}
            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-all cursor-pointer p-0.5"
            title="Remove link"
          >
            <X size={10} />
          </button>
        </div>
      ))}
      {adding ? (
        <div className="space-y-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <input
            ref={titleRef}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Link title (optional)"
            className="w-full px-2 py-1 rounded text-[11px] bg-transparent outline-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
          />
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') setAdding(false) }}
            placeholder="https://..."
            className="w-full px-2 py-1 rounded text-[11px] bg-transparent outline-none
              border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
              focus:border-blue-400 dark:focus:border-blue-500"
          />
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleAdd}
              disabled={!newUrl.trim()}
              className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-500 text-white
                hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Add
            </button>
            <button
              onClick={() => { setAdding(false); setNewTitle(''); setNewUrl('') }}
              className="px-2 py-0.5 rounded text-[10px] font-medium text-slate-500
                hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-blue-500
            dark:hover:text-blue-400 cursor-pointer transition-colors"
        >
          <Plus size={10} /> Add link
        </button>
      )}
    </div>
  )
}

const MAX_ATTACHMENT_SIZE = 512 * 1024 // 500KB
const MAX_ATTACHMENTS = 5
const TEXT_TYPES = ['text/plain', 'text/markdown', 'text/csv', 'application/json', 'text/html', 'text/xml']

function isPreviewable(type) {
  return TEXT_TYPES.some((t) => type?.startsWith(t)) || type?.startsWith('text/')
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/* ── Attachments Section ── */
function AttachmentsSection({ id, attachments }) {
  const dispatch = useDispatch()
  const fileInputRef = useRef(null)
  const [previewing, setPreviewing] = useState(null) // attachment id
  const [error, setError] = useState(null)
  const list = attachments || []

  const handleUpload = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setError(null)

    if (file.size > MAX_ATTACHMENT_SIZE) {
      setError(`File too large (${formatFileSize(file.size)}). Max ${formatFileSize(MAX_ATTACHMENT_SIZE)}.`)
      return
    }
    if (list.length >= MAX_ATTACHMENTS) {
      setError(`Max ${MAX_ATTACHMENTS} attachments per node.`)
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const att = {
        id: crypto.randomUUID(),
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: reader.result,
      }
      dispatch(updateNodeData({ nodeId: id, data: { attachments: [...list, att] } }))
    }
    reader.readAsDataURL(file)
  }, [id, list, dispatch])

  const handleRemove = useCallback((attId) => {
    setPreviewing((p) => p === attId ? null : p)
    dispatch(updateNodeData({ nodeId: id, data: { attachments: list.filter((a) => a.id !== attId) } }))
  }, [id, list, dispatch])

  const handleDownload = useCallback((att) => {
    const a = document.createElement('a')
    a.href = att.dataUrl
    a.download = att.name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }, [])

  const getPreviewContent = useCallback((att) => {
    if (!att.dataUrl) return null
    try {
      const base64 = att.dataUrl.split(',')[1]
      return atob(base64)
    } catch { return null }
  }, [])

  return (
    <div className="space-y-1.5">
      {list.map((att) => (
        <div key={att.id}>
          <div className="flex items-center gap-1.5 group">
            <Paperclip size={10} className="text-slate-400 shrink-0" />
            <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate flex-1 min-w-0" title={att.name}>
              {att.name}
            </span>
            <span className="text-[9px] text-slate-400 shrink-0">{formatFileSize(att.size)}</span>
            {isPreviewable(att.type) && (
              <button
                onClick={() => setPreviewing((p) => p === att.id ? null : att.id)}
                className="text-slate-400 hover:text-blue-500 cursor-pointer transition-colors p-0.5"
                title="Preview"
              >
                <Eye size={10} />
              </button>
            )}
            <button
              onClick={() => handleDownload(att)}
              className="text-slate-400 hover:text-green-500 cursor-pointer transition-colors p-0.5"
              title="Download"
            >
              <Download size={10} />
            </button>
            <button
              onClick={() => handleRemove(att.id)}
              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-all cursor-pointer p-0.5"
              title="Remove"
            >
              <Trash2 size={10} />
            </button>
          </div>
          {previewing === att.id && (
            <pre className="mt-1 p-2 rounded text-[10px] font-mono leading-relaxed max-h-[200px] overflow-auto
              bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700
              text-slate-600 dark:text-slate-300 whitespace-pre-wrap break-all">
              {getPreviewContent(att) || 'Unable to preview'}
            </pre>
          )}
        </div>
      ))}
      {error && (
        <p className="text-[10px] text-red-500 flex items-center gap-1">
          <AlertTriangle size={10} /> {error}
        </p>
      )}
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleUpload} />
      {list.length < MAX_ATTACHMENTS && (
        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-blue-500
            dark:hover:text-blue-400 cursor-pointer transition-colors"
        >
          <Upload size={10} /> Upload file
        </button>
      )}
      {list.length >= MAX_ATTACHMENTS && (
        <span className="text-[9px] text-slate-400 italic">Max {MAX_ATTACHMENTS} attachments reached</span>
      )}
    </div>
  )
}

/* ── Status Updated At (read-only) ── */
function StatusTimestamp({ statusUpdatedAt }) {
  if (!statusUpdatedAt) return <span className="text-[11px] text-slate-400 italic">Never updated</span>
  const d = new Date(statusUpdatedAt)
  const relative = getRelativeTime(d)
  return (
    <span className="text-[11px] text-slate-500 dark:text-slate-400" title={d.toLocaleString()}>
      {relative}
    </span>
  )
}

function getRelativeTime(date) {
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

/* ── Dependencies Summary (read-only) ── */
function DependenciesSummary({ nodeId, nodes, edges }) {
  const upstream = []
  const downstream = []
  const edgeList = edges || []
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  for (const e of edgeList) {
    if (e.target === nodeId) {
      const src = nodeMap.get(e.source)
      if (src) upstream.push(src)
    }
    if (e.source === nodeId) {
      const tgt = nodeMap.get(e.target)
      if (tgt) downstream.push(tgt)
    }
  }

  const renderNode = (n) => {
    const st = n.data?.status || 'not_started'
    const color = STATUS_COLOR_MAP[st] || '#64748b'
    return (
      <div key={n.id} className="flex items-center gap-1.5 py-0.5">
        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate">{n.data?.label || n.id}</span>
        <span className="text-[9px] text-slate-400 ml-auto shrink-0">{st.replace('_', ' ')}</span>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {upstream.length > 0 && (
        <div>
          <p className="text-[9px] uppercase tracking-wider font-semibold text-slate-500 mb-1">Upstream ({upstream.length})</p>
          {upstream.map(renderNode)}
        </div>
      )}
      {downstream.length > 0 && (
        <div>
          <p className="text-[9px] uppercase tracking-wider font-semibold text-slate-500 mb-1">Downstream ({downstream.length})</p>
          {downstream.map(renderNode)}
        </div>
      )}
      {upstream.length === 0 && downstream.length === 0 && (
        <span className="text-[11px] text-slate-400 italic">No direct dependencies</span>
      )}
    </div>
  )
}

/* ── AI Summarize Section ── */
function AiSummarizeSection({ nodeId, nodes, edges }) {
  const { text, loading, stream, cancel, setText } = useStreamingResponse()
  const [expanded, setExpanded] = useState(false)

  const handleSummarize = useCallback(() => {
    setExpanded(true)
    const nodeData = nodes.map((n) => ({
      id: n.id,
      label: n.data?.label || n.id,
      status: n.data?.status || 'not_started',
      taskRole: n.data?.taskRole,
      tags: n.data?.tags,
      dueDate: n.data?.dueDate,
      priority: n.data?.priority,
      description: n.data?.description,
      statusUpdatedAt: n.data?.statusUpdatedAt,
      linkTitles: (n.data?.links || []).map((l) => l.title || l.url),
      attachmentCount: (n.data?.attachments || []).length,
    }))
    const edgeData = edges.map((e) => ({ source: e.source, target: e.target }))
    const knowledge = buildKnowledgeContext(nodes, edges)
    stream('/ai/summarize', {
      sql: '',
      lineage: { nodes: nodeData, edges: edgeData, knowledge },
      model: 'llama3',
      boardType: 'task',
      focusNodeId: nodeId,
      prompt: `Summarize the status of this project board from a manager's perspective. Focus on the selected node (id: ${nodeId}) and its upstream/downstream dependencies. Highlight blockers, overdue tasks, and team member workload. Use the knowledge context (blocking chains, workload facts, risk signals) to provide detailed, actionable insights. Be concise and actionable.`,
    })
  }, [nodeId, nodes, edges, stream])

  if (!expanded) {
    return (
      <ActionButton
        onClick={handleSummarize}
        loading={false}
        disabled={false}
        icon={Sparkles}
        label="AI Summarize"
        color="violet"
      />
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <ActionButton
          onClick={handleSummarize}
          loading={loading}
          onCancel={cancel}
          disabled={false}
          icon={Sparkles}
          label="Regenerate"
          loadingLabel="Stop"
          color="violet"
        />
        {text && !loading && <CopyButton text={text} size={12} />}
      </div>
      <div className="rounded-lg border dark:border-slate-700/50 border-slate-200 overflow-hidden max-h-[300px]">
        <ResponseArea
          text={text}
          loading={loading}
          placeholder="Generating summary..."
          icon={Sparkles}
        />
      </div>
    </div>
  )
}

/* ── Assignee Selector ── */
function AssigneeSelector({ nodeId, nodes, edges }) {
  const dispatch = useDispatch()
  const [adding, setAdding] = useState(false)

  const personNodes = nodes.filter((n) => !n.data?.nodeType && n.data?.taskRole === 'person')
  const personIdSet = new Set(personNodes.map((p) => p.id))

  // Detect assignment edges in both directions (person→task or task→person)
  const assignedEdges = edges.filter(
    (e) =>
      (e.target === nodeId && personIdSet.has(e.source)) ||
      (e.source === nodeId && personIdSet.has(e.target))
  )
  const assignedIds = new Set(
    assignedEdges.map((e) => (e.source === nodeId ? e.target : e.source))
  )

  const unassigned = personNodes.filter((p) => !assignedIds.has(p.id))

  const handleAssign = useCallback((personId) => {
    dispatch(onConnect({ source: personId, target: nodeId }))
    setAdding(false)
  }, [nodeId, dispatch])

  const handleRemove = useCallback((edgeId) => {
    dispatch(deleteEdge(edgeId))
  }, [dispatch])

  return (
    <div className="space-y-1.5">
      {assignedEdges.length > 0 ? (
        assignedEdges.map((edge) => {
          const personId = edge.source === nodeId ? edge.target : edge.source
          const person = personNodes.find((p) => p.id === personId)
          return (
            <div key={edge.id} className="flex items-center justify-between group">
              <span className="text-[11px] text-slate-700 dark:text-slate-300">
                {person?.data?.label || personId}
              </span>
              <button
                onClick={() => handleRemove(edge.id)}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-all cursor-pointer"
                title="Unassign"
              >
                <X size={12} />
              </button>
            </div>
          )
        })
      ) : (
        <span className="text-[11px] text-slate-400 italic">No one assigned</span>
      )}

      {adding ? (
        <div className="space-y-1">
          {unassigned.length > 0 ? (
            unassigned.map((p) => (
              <button
                key={p.id}
                onClick={() => handleAssign(p.id)}
                className="w-full text-left px-2 py-1 rounded text-[11px]
                  text-slate-600 dark:text-slate-300
                  hover:bg-blue-50 dark:hover:bg-blue-900/20
                  transition-colors cursor-pointer"
              >
                {p.data?.label || p.id}
              </button>
            ))
          ) : (
            <span className="text-[10px] text-slate-400 italic">No available members</span>
          )}
          <button
            onClick={() => setAdding(false)}
            className="text-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex items-center gap-1 text-[10px] text-blue-500 hover:text-blue-600
            dark:text-blue-400 dark:hover:text-blue-300 transition-colors cursor-pointer mt-1"
        >
          <Plus size={10} />
          Assign member
        </button>
      )}
    </div>
  )
}

/* ── Main Task Inspector Content ── */
export default function TaskInspectorContent({ id, data, taskRole }) {
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)

  const isPerson = taskRole === 'person'

  return (
    <>
      {/* Status */}
      <Section
        icon={<div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLOR_MAP[data.status] || '#64748b' }} />}
        label="Status"
      >
        <StatusSelector id={id} status={data.status || 'not_started'} />
      </Section>

      {/* Status Last Updated */}
      <Section icon={<Clock size={12} className="text-slate-500" />} label="Last Updated">
        <StatusTimestamp statusUpdatedAt={data.statusUpdatedAt} />
      </Section>

      {/* Priority – tasks only */}
      {!isPerson && (
        <Section icon={<Flag size={12} className="text-slate-500" />} label="Priority">
          <PrioritySelector id={id} priority={data.priority} />
        </Section>
      )}

      {/* Due Date – tasks only */}
      {!isPerson && (
        <Section icon={<CalendarDays size={12} className="text-slate-500" />} label="Due Date">
          <DueDateInput id={id} dueDate={data.dueDate} status={data.status} />
        </Section>
      )}

      {/* Description */}
      <Section icon={<FileText size={12} className="text-slate-500" />} label="Description">
        <DescriptionEditor id={id} description={data.description} />
      </Section>

      {/* Links – tasks only */}
      {!isPerson && (
        <Section icon={<Link2 size={12} className="text-slate-500" />} label="Links">
          <LinksEditor id={id} links={data.links} />
        </Section>
      )}

      {/* Attachments – tasks only */}
      {!isPerson && (
        <Section icon={<Paperclip size={12} className="text-slate-500" />} label="Attachments">
          <AttachmentsSection id={id} attachments={data.attachments} />
        </Section>
      )}

      {/* Assign Member – tasks only */}
      {!isPerson && (
        <Section icon={<Users size={12} className="text-slate-500" />} label="Assigned To">
          <AssigneeSelector nodeId={id} nodes={nodes} edges={edges} />
        </Section>
      )}

      {/* Dependencies */}
      <Section icon={<svg className="w-3 h-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M2 6h8M8 3l3 3-3 3" />
      </svg>} label="Dependencies">
        <DependenciesSummary nodeId={id} nodes={nodes} edges={edges} />
      </Section>

      {/* Divider */}
      <div className="border-t dark:border-slate-700/40 border-slate-200/80 my-1" />

      {/* AI Summarize */}
      <Section icon={<Sparkles size={12} className="text-violet-500" />} label="AI Summary">
        <AiSummarizeSection nodeId={id} nodes={nodes} edges={edges} />
      </Section>
    </>
  )
}
