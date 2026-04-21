import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Markdown from 'react-markdown'
import {
  MessageSquare,
  Send,
  Loader2,
  Bot,
  User,
  Square,
  ArrowRight,
  CircleDot,
  Plus,
  ChevronDown,
  Trash2,
  Pencil,
  Download,
  RotateCcw,
} from 'lucide-react'
import { useSelector, useDispatch } from 'react-redux'
import toast from 'react-hot-toast'
import {
  selectNodes,
  selectEdges,
} from '../../../../store/playgroundSlice'
import {
  getOrCreateBoardChats,
  createSession,
  setActiveSession,
  addMessage,
  editMessage,
  deleteSession,
  selectSessions,
  selectActiveSession,
} from '../../../../store/chatSlice'
import {
  MODEL_OPTIONS,
  getModel,
  validateChatMessage,
  containsSecrets,
} from '../../../../utils/aiConstants'
import { applyFix } from '../../../../store/thunks/aiThunks'
import { parseCode } from '../../../../store/thunks/parserThunks'
import { isSqlDialect, getDialectConfig, getBoardCategory } from '../../../../config/sqlDialects'
import ConfirmModal from '../../../../components/ConfirmModal'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { CopyButton, mdComponents, StreamingText } from './SharedAiComponents'
import { buildKnowledgeContext } from '../../../../utils/knowledgeGraph'

const SUGGESTIONS_BY_TYPE = {
  task: [
    'What is blocking each team member and what is the root cause?',
    'Summarize each team member\'s workload and blockers',
    'Which tasks are at risk and why?',
    'What is the critical path to completion?',
  ],
  sql: [
    'What tables feed the final output?',
    'Which joins could be optimized?',
    'Explain the CTE chain step by step',
    'Generate descriptions for all nodes',
  ],
  airflow: [
    'What is the critical path in this DAG?',
    'Which tasks have the most dependencies?',
    'Explain the task execution order',
    'Generate descriptions for all nodes',
  ],
}

export default function ChatTab({ sql, lineage, boardId, fixRequest, onFixRequestConsumed, onImportSql, boardType = 'task' }) {
  const [input, setInput] = useState('')
  const [showSessions, setShowSessions] = useState(false)
  const [fixMessageIndex, setFixMessageIndex] = useState(null)
  const { text, loading, stream, cancel, setText } = useStreamingResponse()
  const messagesEndRef = useRef(null)
  const scrollContainerRef = useRef(null)
  const inputRef = useRef(null)
  const sessionListRef = useRef(null)
  const dispatch = useDispatch()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)

  const [editingIndex, setEditingIndex] = useState(null)
  const [editingText, setEditingText] = useState('')
  const [applyingFix, setApplyingFix] = useState(false)
  const fixedCodeRef = useRef(null)
  const [selectedModel, setSelectedModel] = useState(getModel(boardType))
  const [showModelPicker, setShowModelPicker] = useState(false)
  const modelPickerRef = useRef(null)
  const [secretWarning, setSecretWarning] = useState(null) // { types, onConfirm }

  // Ensure board has at least one session
  useEffect(() => {
    if (boardId) dispatch(getOrCreateBoardChats(boardId))
  }, [boardId, dispatch])

  const sessions = useSelector(selectSessions(boardId))
  const activeSession = useSelector(selectActiveSession(boardId))
  const messages = activeSession?.messages || []

  // Scroll to bottom only on mount (panel open / tab switch)
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'instant' })
  }, [])

  // When streaming finishes, persist the assistant message
  const pendingFixRef = useRef(false)
  useEffect(() => {
    if (!loading && text && boardId && activeSession) {
      dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'assistant', content: text }))
      if (pendingFixRef.current) {
        setFixMessageIndex(messages.length)
        pendingFixRef.current = false
      }
      setText('')
    }
  }, [loading, text, boardId, activeSession, dispatch, setText, messages.length])

  // Handle incoming fix request — auto-send to /ai/fix-script
  const fixConsumedRef = useRef(null)
  useEffect(() => {
    if (!fixRequest || !boardId || !activeSession || loading) return
    if (fixConsumedRef.current === fixRequest) return
    fixConsumedRef.current = fixRequest
    fixedCodeRef.current = null

    const isSqlBoard = isSqlDialect(boardType)
    const truncated = fixRequest.code.length > 200
      ? fixRequest.code.slice(0, 200) + '...'
      : fixRequest.code
    const lang = isSqlBoard ? 'sql' : 'python'
    const scriptLabel = isSqlBoard ? 'SQL script' : 'DAG script'
    const userMsg = `Fix this broken ${scriptLabel} (\`${fixRequest.filename}\`):\n\nError: ${fixRequest.error}\n\n\`\`\`${lang}\n${truncated}\n\`\`\``
    dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'user', content: userMsg }))

    pendingFixRef.current = true
    stream('/ai/fix-script', { code: fixRequest.code, error: fixRequest.error, filename: fixRequest.filename, model: selectedModel, format: isSqlBoard ? 'sql' : 'airflow' })
    onFixRequestConsumed?.()
  }, [fixRequest, boardId, activeSession, loading, dispatch, stream, onFixRequestConsumed, boardType])

  // Close session dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (sessionListRef.current && !sessionListRef.current.contains(e.target)) {
        setShowSessions(false)
      }
      if (modelPickerRef.current && !modelPickerRef.current.contains(e.target)) {
        setShowModelPicker(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const buildLineageContext = useCallback(() => {
    if (lineage && Object.keys(lineage).length > 0) return lineage

    const isTaskBoard = getBoardCategory(boardType) === 'task'

    const mappedNodes = nodes.map((n) => {
      const base = {
        id: n.id,
        label: n.data?.label || n.id,
        type: n.data?.type || 'table',
        columns: n.data?.columns,
        joins: n.data?.joins,
        where: n.data?.where,
        groupBy: n.data?.groupBy,
        tags: n.data?.tags,
        status: n.data?.status,
      }
      if (isTaskBoard) {
        base.taskRole = n.data?.taskRole
        base.priority = n.data?.priority
        base.dueDate = n.data?.dueDate
        base.description = n.data?.description
        base.statusUpdatedAt = n.data?.statusUpdatedAt
        base.linkTitles = (n.data?.links || []).map((l) => l.title || l.url)
        base.attachmentCount = (n.data?.attachments || []).length
      }
      return base
    })

    const mappedEdges = edges.map((e) => ({ source: e.source, target: e.target }))

    const result = { nodes: mappedNodes, edges: mappedEdges }

    if (isTaskBoard) {
      result.knowledge = buildKnowledgeContext(nodes, edges)
    }

    return result
  }, [lineage, nodes, edges, boardType])

  const handleSend = async (msg) => {
    const val = msg || input.trim()
    if (!val || loading || !boardId || !activeSession) return

    const msgErr = validateChatMessage(val)
    if (msgErr) { toast.error(msgErr); return }

    const secrets = containsSecrets(val)
    if (secrets.found) {
      setSecretWarning({
        types: secrets.types,
        onConfirm: () => {
          setSecretWarning(null)
          doSend(val)
        },
      })
      return
    }

    await doSend(val)
  }

  const doSend = async (val) => {
    dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'user', content: val }))
    setInput('')
    const boardLineage = buildLineageContext()
    const history = [...messages]
    stream('/ai/chat', { message: val, sql: sql || '', lineage: boardLineage, history, model: selectedModel, boardType: boardType || '' })
  }

  const handleNewChat = () => {
    if (!boardId) return
    dispatch(createSession(boardId))
    setShowSessions(false)
  }

  const handleSwitchSession = (sessionId) => {
    if (!boardId) return
    dispatch(setActiveSession({ boardId, sessionId }))
    setShowSessions(false)
  }

  const handleDeleteSession = (e, sessionId) => {
    e.stopPropagation()
    if (!boardId) return
    dispatch(deleteSession({ boardId, sessionId }))
  }

  const handleEditSave = () => {
    if (!editingText.trim() || editingIndex == null || !boardId || !activeSession) return
    const edited = editingText.trim()
    dispatch(editMessage({ boardId, sessionId: activeSession.id, messageIndex: editingIndex, newContent: edited }))
    setEditingIndex(null)
    setEditingText('')

    const truncatedHistory = messages.slice(0, editingIndex)
    const boardLineage = buildLineageContext()
    stream('/ai/chat', { message: edited, sql: sql || '', lineage: boardLineage, history: truncatedHistory, model: selectedModel, boardType: boardType || '' })
  }

  const handleReload = (i) => {
    if (loading || !boardId || !activeSession) return
    const msg = messages[i]
    if (!msg || msg.role !== 'user') return

    dispatch(editMessage({ boardId, sessionId: activeSession.id, messageIndex: i, newContent: msg.content }))

    const truncatedHistory = messages.slice(0, i)
    const boardLineage = buildLineageContext()
    stream('/ai/chat', { message: msg.content, sql: sql || '', lineage: boardLineage, history: truncatedHistory, model: selectedModel, boardType: boardType || '' })
  }

  // Call /ai/apply-fix to get the fixed code (with caching)
  const getFixedCode = async () => {
    if (fixedCodeRef.current) return fixedCodeRef.current
    const req = fixConsumedRef.current
    if (!req) return null
    const result = await dispatch(applyFix({
      code: req.code,
      error: req.error,
      filename: req.filename,
      model: selectedModel,
      format: isSqlDialect(boardType) ? 'sql' : 'airflow',
    })).unwrap()
    if (!result.fixed_code) throw new Error(result.error || 'AI was unable to produce a valid fix')
    fixedCodeRef.current = result.fixed_code
    return result.fixed_code
  }

  const handleDownloadFixedScript = async (filename) => {
    try {
      setApplyingFix(true)
      const code = await getFixedCode()
      if (!code) return
      const isSqlBoard = isSqlDialect(boardType)
      const blob = new Blob([code], { type: isSqlBoard ? 'text/sql' : 'text/x-python' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || (isSqlBoard ? 'fixed_query.sql' : 'fixed_dag.py')
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'assistant', content: `Failed to generate fix: ${err.message}` }))
    } finally {
      setApplyingFix(false)
    }
  }

  const handleGenerateLineage = async () => {
    try {
      setApplyingFix(true)
      const code = await getFixedCode()
      if (!code) return
      const data = await dispatch(parseCode({
        code,
        format: isSqlDialect(boardType) ? 'sql' : 'airflow',
        dialect: getDialectConfig(boardType).sqlDialect,
      })).unwrap()
      if (data.error) throw new Error(data.error)
      onImportSql?.(data)
      dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'assistant', content: 'Lineage generated successfully! Check the canvas.' }))
    } catch (err) {
      const msg = err?.message || err?.payload?.message || 'Failed to generate lineage'
      dispatch(addMessage({ boardId, sessionId: activeSession.id, role: 'assistant', content: `Failed to generate lineage: ${msg}` }))
    } finally {
      setApplyingFix(false)
    }
  }

  const isEmpty = messages.length === 0 && !text && !loading

  return (
    <>
    <div className="flex flex-col h-full">
      {/* Session header bar */}
      <div className="px-3 py-2 border-b dark:border-slate-700/40 border-slate-200/80
        flex items-center justify-between gap-2">
        <div className="relative flex-1 min-w-0" ref={sessionListRef}>
          <button
            onClick={() => setShowSessions(!showSessions)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px]
              dark:text-slate-300 text-slate-600 dark:bg-slate-800/60 bg-slate-50
              border dark:border-slate-700/50 border-slate-200/60
              hover:dark:bg-slate-700/60 hover:bg-slate-100
              transition-colors w-full min-w-0"
          >
            <MessageSquare size={10} className="shrink-0 dark:text-brand-400 text-brand-500" />
            <span className="truncate">{activeSession?.title || 'New Chat'}</span>
            <ChevronDown size={10} className={`shrink-0 ml-auto transition-transform ${showSessions ? 'rotate-180' : ''}`} />
          </button>

          {/* Session dropdown */}
          <AnimatePresence>
            {showSessions && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute top-full left-0 right-0 mt-1 z-50 rounded-lg overflow-hidden
                  dark:bg-slate-800 bg-white
                  border dark:border-slate-700/60 border-slate-200
                  shadow-xl max-h-48 overflow-y-auto"
              >
                {sessions.map((sess) => (
                  <button
                    key={sess.id}
                    onClick={() => handleSwitchSession(sess.id)}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-[11px]
                      transition-colors group
                      ${sess.id === activeSession?.id
                        ? 'dark:bg-brand-500/15 bg-brand-50 dark:text-brand-300 text-brand-700'
                        : 'dark:text-slate-400 text-slate-500 hover:dark:bg-slate-700/60 hover:bg-slate-50'
                      }`}
                  >
                    <CircleDot size={8} className={`shrink-0 ${sess.id === activeSession?.id ? 'dark:text-brand-400 text-brand-500' : 'dark:text-slate-600 text-slate-300'}`} />
                    <span className="truncate flex-1">{sess.title}</span>
                    <span className="shrink-0 text-[9px] dark:text-slate-600 text-slate-500">
                      {sess.messages.length}
                    </span>
                    {sessions.length > 1 && (
                      <button
                        onClick={(e) => handleDeleteSession(e, sess.id)}
                        className="shrink-0 p-0.5 rounded opacity-0 group-hover:opacity-100
                          hover:dark:bg-red-500/20 hover:bg-red-50 dark:text-slate-500 text-slate-500
                          hover:dark:text-red-400 hover:text-red-500 transition-all"
                      >
                        <Trash2 size={9} />
                      </button>
                    )}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Model selector */}
        <div className="relative shrink-0" ref={modelPickerRef}>
          <button
            onClick={() => setShowModelPicker(!showModelPicker)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px]
              dark:text-slate-400 text-slate-500 dark:bg-slate-800/60 bg-slate-50
              border dark:border-slate-700/50 border-slate-200/60
              hover:dark:bg-slate-700/60 hover:bg-slate-100
              transition-colors"
            title="Select AI model"
          >
            <Bot size={10} className="shrink-0 dark:text-violet-400 text-violet-500" />
            <span className="max-w-[80px] truncate">
              {MODEL_OPTIONS.find((m) => m.id === selectedModel)?.label || 'Model'}
            </span>
            <ChevronDown size={9} className={`shrink-0 transition-transform ${showModelPicker ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
            {showModelPicker && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.12 }}
                className="absolute top-full right-0 mt-1 z-50 rounded-lg overflow-hidden
                  dark:bg-slate-800 bg-white
                  border dark:border-slate-700/60 border-slate-200
                  shadow-xl min-w-[160px]"
              >
                {MODEL_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    disabled={!m.enabled}
                    onClick={() => {
                      if (m.enabled) {
                        setSelectedModel(m.id)
                        setShowModelPicker(false)
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-left text-[11px]
                      transition-colors
                      ${!m.enabled
                        ? 'dark:text-slate-600 text-slate-300 cursor-not-allowed'
                        : m.id === selectedModel
                          ? 'dark:bg-violet-500/15 bg-violet-50 dark:text-violet-300 text-violet-700'
                          : 'dark:text-slate-400 text-slate-500 hover:dark:bg-slate-700/60 hover:bg-slate-50'
                      }`}
                  >
                    <CircleDot size={8} className={`shrink-0 ${
                      !m.enabled
                        ? 'dark:text-slate-700 text-slate-300'
                        : m.id === selectedModel
                          ? 'dark:text-violet-400 text-violet-500'
                          : 'dark:text-slate-600 text-slate-500'
                    }`} />
                    <span className="flex-1">{m.label}</span>
                    {!m.enabled && (
                      <span className="text-[9px] dark:text-slate-600 text-slate-500 italic">
                        No API key
                      </span>
                    )}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          onClick={handleNewChat}
          title="New Chat"
          className="shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium
            dark:bg-brand-500/15 bg-brand-50 dark:text-brand-400 text-brand-600
            hover:dark:bg-brand-500/25 hover:bg-brand-100
            transition-colors"
        >
          <Plus size={11} />
          New
        </button>
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 py-3">
        {isEmpty && (
          <div className="flex flex-col items-center justify-center h-full gap-4 px-4">
            <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-brand-500/20 to-violet-500/20
              flex items-center justify-center
              dark:border-brand-500/20 border border-brand-200/50">
              <MessageSquare size={18} className="dark:text-brand-400 text-brand-500" />
            </div>
            <div className="text-center">
              <p className="text-xs font-medium dark:text-slate-300 text-slate-600 mb-1">Ask about your pipeline</p>
              <p className="text-[11px] dark:text-slate-500 text-slate-500 leading-relaxed">
                I can help you understand dependencies,<br />trace data flow, and explain transforms.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 w-full max-w-[240px]">
              {(SUGGESTIONS_BY_TYPE[getBoardCategory(boardType)]).map((s, idx) => (
                <motion.button
                  key={s}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: 0.1 + idx * 0.05 }}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSend(s)}
                  className="text-left text-[11px] px-3 py-2 rounded-lg transition-colors duration-150
                    dark:bg-slate-800/60 bg-slate-50 dark:text-slate-400 text-slate-500
                    border dark:border-slate-700/50 border-slate-200/60
                    hover:dark:bg-slate-700/60 hover:bg-slate-100
                    hover:dark:text-slate-300 hover:text-slate-700
                    hover:dark:border-slate-600 hover:border-slate-300
                    disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <ArrowRight size={10} className="shrink-0 dark:text-brand-500 text-brand-400" />
                    {s}
                  </span>
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {/* Message list */}
        {!isEmpty && (
          <div className="space-y-3">
            {messages.map((m, i) => (
              <motion.div
                key={i}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, layout: { duration: 0.15 } }}
                className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                {/* Avatar */}
                <div className={`shrink-0 w-6 h-6 rounded-lg flex items-center justify-center mt-0.5
                  ${m.role === 'user'
                    ? 'bg-linear-to-br from-brand-500 to-brand-600'
                    : 'dark:bg-slate-700 bg-slate-200'
                  }`}
                >
                  {m.role === 'user'
                    ? <User size={11} className="text-white" />
                    : <Bot size={11} className="dark:text-slate-300 text-slate-600" />
                  }
                </div>
                {/* Bubble */}
                <div className={`group relative max-w-[80%] text-sm leading-[1.6] break-words overflow-wrap-anywhere
                  ${m.role === 'user'
                    ? 'px-3 py-2 my-5 rounded-2xl rounded-tr-md dark:bg-brand-500/15 bg-brand-50 dark:text-brand-200 text-brand-800'
                    : 'px-3 py-2 rounded-2xl rounded-tl-md dark:bg-slate-800/70 bg-slate-50 dark:text-slate-300 text-slate-700 border dark:border-slate-700/40 border-slate-200/60'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <Markdown components={mdComponents}>
                      {m.content}
                    </Markdown>
                  ) : editingIndex === i ? (
                    <div className="flex flex-col gap-1.5 min-w-45">
                      <textarea
                        autoFocus
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault()
                            handleEditSave()
                          }
                          if (e.key === 'Escape') {
                            setEditingIndex(null)
                            setEditingText('')
                          }
                        }}
                        className="w-full bg-transparent text-sm leading-[1.6] resize-none outline-none
                          dark:text-brand-200 text-brand-800"
                        rows={Math.min(6, editingText.split('\n').length + 1)}
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => { setEditingIndex(null); setEditingText('') }}
                          className="px-2 py-0.5 rounded text-[10px] dark:text-slate-400 text-slate-500
                            hover:dark:bg-slate-700 hover:bg-slate-200 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleEditSave}
                          className="px-2 py-0.5 rounded text-[10px] bg-brand-500 text-white
                            hover:bg-brand-600 transition-colors"
                        >
                          Save & Send
                        </button>
                      </div>
                    </div>
                  ) : (
                        <span>{m.content}</span>
                  )}
                  {m.role === 'user' && editingIndex !== i && (
                    <div className="flex items-center gap-1 absolute -bottom-5 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleReload(i)}
                        disabled={loading}
                        title="Resend"
                        className="p-1 rounded-md dark:text-slate-400 text-slate-500
                          hover:dark:bg-slate-600 hover:bg-slate-200 transition-colors
                          disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <RotateCcw size={11} />
                      </button>
                      <button
                        onClick={() => { setEditingIndex(i); setEditingText(m.content) }}
                        title="Edit message"
                        className="p-1 rounded-md dark:text-slate-400 text-slate-500
                          hover:dark:bg-slate-600 hover:bg-slate-200 transition-colors"
                      >
                        <Pencil size={11} />
                      </button>
                      <CopyButton text={m.content} size={11} />
                    </div>
                  )}
                  {m.role === 'assistant' && (
                    <div className="flex justify-end mt-1 -mb-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <CopyButton text={m.content} size={11} />
                    </div>
                  )}
                  {m.role === 'assistant' && i === fixMessageIndex && (
                    <div className="flex gap-2 mt-2 pt-2 border-t dark:border-slate-700/40 border-slate-200/60">
                      <button
                        onClick={() => handleDownloadFixedScript(fixConsumedRef.current?.filename)}
                        disabled={applyingFix}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium
                          dark:bg-emerald-500/15 bg-emerald-50 dark:text-emerald-300 text-emerald-700
                          hover:dark:bg-emerald-500/25 hover:bg-emerald-100
                          border dark:border-emerald-500/20 border-emerald-200/60
                          transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {applyingFix ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                        Download Fixed Script
                      </button>
                      <button
                        onClick={() => handleGenerateLineage()}
                        disabled={applyingFix}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium
                          dark:bg-brand-500/15 bg-brand-50 dark:text-brand-300 text-brand-700
                          hover:dark:bg-brand-500/25 hover:bg-brand-100
                          border dark:border-brand-500/20 border-brand-200/60
                          transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {applyingFix ? <Loader2 size={12} className="animate-spin" /> : <ArrowRight size={12} />}
                        Generate Lineage
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}

            {/* Streaming response */}
            {(loading || text) && (messages[messages.length - 1]?.role !== 'assistant') && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-2.5"
              >
                <div className="shrink-0 w-6 h-6 rounded-lg flex items-center justify-center mt-0.5
                  dark:bg-slate-700 bg-slate-200">
                  <Bot size={11} className="dark:text-slate-300 text-slate-600" />
                </div>
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-2xl rounded-tl-md text-sm leading-[1.6] break-words overflow-wrap-anywhere
                  dark:bg-slate-800/70 bg-slate-50 dark:text-slate-300 text-slate-700
                  border dark:border-slate-700/40 border-slate-200/60
                  ${loading ? 'bubble-shimmer bubble-glow' : ''}`}
                >
                  <StreamingText text={text} loading={loading} />
                </div>
              </motion.div>
            )}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input area */}
      <div className="px-3 pb-3 pt-2">
        <div className="flex items-end gap-2 p-1.5 rounded-xl
          dark:bg-slate-800/80 bg-slate-50
          border dark:border-slate-700/50 border-slate-200/80
          focus-within:dark:border-brand-500/40 focus-within:border-brand-400/60
          transition-colors">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              // Auto-resize
              e.target.style.height = 'auto'
              e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder="Ask about your pipeline..."
            rows={1}
            className="flex-1 text-sm px-2 py-1.5 bg-transparent resize-none
              dark:text-slate-200 text-slate-800
              outline-none
              placeholder:dark:text-slate-500 placeholder:text-slate-500
              max-h-[100px]"
          />
          <button
            onClick={() => loading ? (pendingFixRef.current = false, cancel()) : handleSend()}
            disabled={!input.trim() && !loading}
            className={`shrink-0 p-1.5 rounded-lg transition-all duration-150
              disabled:opacity-30 disabled:cursor-not-allowed
              ${loading
                ? 'dark:bg-red-500/15 bg-red-50 dark:text-red-400 text-red-500 hover:dark:bg-red-500/25 hover:bg-red-100'
                : 'dark:bg-brand-500/15 bg-brand-50 dark:text-brand-400 text-brand-600 hover:dark:bg-brand-500/25 hover:bg-brand-100'
              }`}
          >
            {loading ? <Square size={13} className="fill-current" /> : <Send size={13} />}
          </button>
        </div>
        <p className="text-[10px] dark:text-slate-600 text-slate-500 mt-1.5 text-center">
          Shift+Enter for new line
        </p>
      </div>
    </div>

    <ConfirmModal
      open={!!secretWarning}
      title="Sensitive Data Detected"
      message={secretWarning ? (
        <>
          Your message appears to contain sensitive data
          (<span className="font-semibold dark:text-slate-300 text-slate-700">{secretWarning.types.join(', ')}</span>).
          This will be sent to the AI model. Are you sure you want to continue?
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
