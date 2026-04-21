import { useState, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import {
  History,
  Save,
  RotateCcw,
  Pencil,
  Trash2,
  Check,
} from 'lucide-react'
import {
  selectNodes,
  selectEdges,
  selectVersionHistory,
  saveSnapshot,
  restoreSnapshot as restoreHistorySnapshot,
  deleteSnapshot,
  renameSnapshot,
} from '../../../../store/playgroundSlice'
import { formatTimestamp, HistoryDiffBadge } from '../../utils/workspaceHelpers'

export default function HistoryPanel() {
  const dispatch = useDispatch()
  const graphNodes = useSelector(selectNodes)
  const graphEdges = useSelector(selectEdges)
  const versionHistory = useSelector(selectVersionHistory)

  const [newLabel, setNewLabel] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editLabel, setEditLabel] = useState('')

  const handleHistorySave = useCallback(() => {
    dispatch(saveSnapshot(newLabel.trim() || undefined))
    setNewLabel('')
  }, [dispatch, newLabel])

  const handleHistoryRestore = useCallback((id) => {
    dispatch(restoreHistorySnapshot(id))
  }, [dispatch])

  const handleHistoryDelete = useCallback((id) => {
    dispatch(deleteSnapshot(id))
  }, [dispatch])

  const startHistoryEdit = useCallback((snap) => {
    setEditingId(snap.id)
    setEditLabel(snap.label)
  }, [])

  const commitHistoryEdit = useCallback(() => {
    if (editingId && editLabel.trim()) {
      dispatch(renameSnapshot({ id: editingId, label: editLabel.trim() }))
    }
    setEditingId(null)
    setEditLabel('')
  }, [dispatch, editingId, editLabel])

  const sortedHistory = useMemo(() => [...versionHistory].reverse(), [versionHistory])

  return (
    <>
      {/* History Header */}
      <div className="flex items-center justify-between px-3 py-3
        border-b dark:border-slate-700/40 border-slate-200/80">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-purple-500/20 flex items-center justify-center">
            <History className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="min-w-0">
            <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 block leading-tight">
              History
            </span>
            <span className="text-[10px] dark:text-slate-500 text-slate-500 leading-none">
              {sortedHistory.length} snapshot{sortedHistory.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Save new snapshot */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b dark:border-slate-700/60 border-slate-200/80">
        <input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleHistorySave() }}
          placeholder="Snapshot label (optional)"
          className="flex-1 px-2 py-1 rounded text-[11px] font-mono bg-transparent outline-none
            border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300
            focus:border-purple-400 dark:focus:border-purple-500 transition-colors"
        />
        <button
          onClick={handleHistorySave}
          title="Save snapshot"
          disabled={graphNodes.length === 0}
          className="p-1.5 rounded-lg transition-colors cursor-pointer
            dark:text-slate-400 text-slate-500
            hover:dark:bg-purple-500/20 hover:bg-purple-50
            hover:dark:text-purple-400 hover:text-purple-600
            disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Save size={14} />
        </button>
      </div>

      {/* Snapshot list */}
      <div className="flex-1 overflow-auto">
        {sortedHistory.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-xs dark:text-slate-500 text-slate-500 text-center px-6">
              No snapshots yet.<br />Save a snapshot to track versions of your canvas.
            </p>
          </div>
        ) : (
          <div className="py-1">
            <AnimatePresence>
              {sortedHistory.map((snap) => (
                <motion.div
                  key={snap.id}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.15 }}
                  className="px-4 py-2 border-b dark:border-slate-800/60 border-slate-100/80
                    hover:dark:bg-slate-800/40 hover:bg-slate-50/60 transition-colors"
                >
                  {/* Label row */}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    {editingId === snap.id ? (
                      <div className="flex items-center gap-1 flex-1 min-w-0">
                        <input
                          value={editLabel}
                          onChange={(e) => setEditLabel(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') commitHistoryEdit(); if (e.key === 'Escape') setEditingId(null) }}
                          autoFocus
                          className="flex-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-transparent outline-none
                            border border-purple-400 dark:border-purple-500 text-slate-700 dark:text-slate-200"
                        />
                        <button onClick={commitHistoryEdit} className="p-0.5 cursor-pointer text-purple-500 hover:text-purple-400">
                          <Check size={12} />
                        </button>
                      </div>
                    ) : (
                      <span
                        className="text-[11px] font-medium dark:text-slate-200 text-slate-700 truncate flex-1 min-w-0"
                        title={snap.label}
                      >
                        {snap.label}
                      </span>
                    )}
                    <span className="text-[10px] dark:text-slate-500 text-slate-500 shrink-0">
                      {formatTimestamp(snap.timestamp)}
                    </span>
                  </div>

                  {/* Stats + diff badges */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] dark:text-slate-500 text-slate-500">
                      {snap.nodeCount} nodes, {snap.edgeCount} edges
                    </span>
                    <HistoryDiffBadge current={graphNodes.length} snapshot={snap.nodeCount} label="nodes" />
                    <HistoryDiffBadge current={graphEdges.length} snapshot={snap.edgeCount} label="edges" />
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleHistoryRestore(snap.id)}
                      title="Restore this snapshot"
                      className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer
                        dark:text-purple-400 text-purple-600
                        hover:dark:bg-purple-500/20 hover:bg-purple-50
                        transition-colors"
                    >
                      <RotateCcw size={10} />
                      Restore
                    </button>
                    {editingId !== snap.id && (
                      <button
                        onClick={() => startHistoryEdit(snap)}
                        title="Rename"
                        className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer
                          dark:text-slate-400 text-slate-500
                          hover:dark:bg-slate-700/50 hover:bg-slate-200/50
                          transition-colors"
                      >
                        <Pencil size={10} />
                        Rename
                      </button>
                    )}
                    <button
                      onClick={() => handleHistoryDelete(snap.id)}
                      title="Delete snapshot"
                      className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer
                        dark:text-red-400 text-red-600
                        hover:dark:bg-red-500/20 hover:bg-red-50
                        transition-colors"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Footer with count */}
      {sortedHistory.length > 0 && (
        <div className="px-4 py-1.5 border-t dark:border-slate-700/60 border-slate-200/80">
          <span className="text-[10px] dark:text-slate-500 text-slate-500">
            {sortedHistory.length} snapshot{sortedHistory.length !== 1 ? 's' : ''} (max {30})
          </span>
        </div>
      )}
    </>
  )
}
