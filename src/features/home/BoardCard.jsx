import { useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Trash2, ClipboardList, Wind, AlertTriangle } from 'lucide-react'
import { useDispatch } from 'react-redux'
import { deleteBoard } from '../../store/boardSlice'
import { isSqlDialect, getDialectConfig } from '../../config/sqlDialects'

export default function BoardCard({ board, index }) {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const nodeCount = board.nodes?.length || 0
  const edgeCount = board.edges?.length || 0
  const date = new Date(board.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const TYPE_CONFIG = {
    task: { icon: ClipboardList, label: 'Task Board', gradient: 'from-brand-500/10 to-brand-600/10 dark:from-brand-500/10 dark:to-brand-600/10', iconColor: 'dark:text-brand-400 text-brand-600', badgeBg: 'dark:bg-slate-700/50 bg-slate-100', badgeText: 'dark:text-slate-400 text-slate-500' },
    airflow: { icon: Wind, label: 'Airflow', gradient: 'from-sky-500/10 to-sky-600/10 dark:from-sky-500/10 dark:to-sky-600/10', iconColor: 'dark:text-sky-400 text-sky-600', badgeBg: 'dark:bg-sky-500/10 bg-sky-50', badgeText: 'dark:text-sky-400 text-sky-600' },
  }
  let tc = TYPE_CONFIG[board.type]
  if (!tc && isSqlDialect(board.type)) {
    const d = getDialectConfig(board.type)
    const dialectGradients = {
      snowflake: 'from-sky-500/10 to-cyan-400/10 dark:from-sky-500/10 dark:to-cyan-400/10',
      postgresql: 'from-indigo-500/10 to-blue-400/10 dark:from-indigo-500/10 dark:to-blue-400/10',
      mysql: 'from-orange-500/10 to-amber-400/10 dark:from-orange-500/10 dark:to-amber-400/10',
      bigquery: 'from-emerald-500/10 to-teal-400/10 dark:from-emerald-500/10 dark:to-teal-400/10',
    }
    tc = { icon: d.icon, label: d.label, gradient: dialectGradients[board.type] || 'from-slate-500/10 to-slate-600/10 dark:from-slate-500/10 dark:to-slate-600/10', iconColor: d.iconColor, badgeBg: 'dark:bg-slate-700/50 bg-slate-100', badgeText: d.iconColor }
  }
  if (!tc) tc = TYPE_CONFIG.task
  const TypeIcon = tc.icon

  const handleDelete = (e) => {
    e.stopPropagation()
    setShowDeleteConfirm(true)
  }

  const confirmDelete = () => {
    dispatch(deleteBoard(board.id))
    setShowDeleteConfirm(false)
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, boxShadow: '0 8px 30px rgba(0,0,0,0.12)' }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      onClick={() => navigate(`/playground/${board.id}`)}
      className="group relative rounded-2xl p-5 cursor-pointer
        dark:bg-slate-800/50 bg-white
        border dark:border-slate-700/50 border-slate-200
        hover:dark:border-slate-600 hover:border-slate-300
        hover:dark:bg-slate-800/70 hover:bg-white/90
        backdrop-blur-sm shadow-sm
        transition-colors duration-200"
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tc.gradient}
          flex items-center justify-center`}>
          <TypeIcon size={18} className={tc.iconColor} />
        </div>
        <button
          onClick={handleDelete}
          className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100
            dark:text-slate-500 text-slate-500
            hover:dark:text-red-400 hover:text-red-500
            hover:dark:bg-red-500/10 hover:bg-red-50
            transition-all duration-200"
          aria-label="Delete board"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800 mb-1 truncate">
        {board.name}
      </h3>
      <div className="flex items-center gap-2 mb-1">
        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${tc.badgeBg} ${tc.badgeText}`}>
          <TypeIcon size={10} />
          {tc.label}
        </span>
      </div>
      <p className="text-xs dark:text-slate-500 text-slate-500">
        {nodeCount} nodes · {edgeCount} edges
      </p>
      <p className="text-xs dark:text-slate-600 text-slate-500 mt-2">
        {date}
      </p>

      {/* Full-screen delete confirmation modal via portal */}
      {createPortal(
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setShowDeleteConfirm(false)}
              className="fixed inset-0 z-[9999] flex items-center justify-center
                bg-black/50 dark:bg-black/70 backdrop-blur-sm"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                transition={{ duration: 0.15 }}
                onClick={(e) => e.stopPropagation()}
                className="flex flex-col items-center gap-4 px-8 py-6 rounded-2xl
                  dark:bg-slate-800 bg-white
                  border dark:border-slate-700 border-slate-200
                  shadow-2xl w-[340px]"
              >
                <div className="w-12 h-12 rounded-full flex items-center justify-center
                  dark:bg-red-500/15 bg-red-50">
                  <AlertTriangle size={24} className="dark:text-red-400 text-red-500" />
                </div>
                <div className="text-center">
                  <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800 mb-1">
                    Delete Board
                  </h3>
                  <p className="text-xs dark:text-slate-400 text-slate-500 leading-relaxed">
                    Are you sure you want to delete{' '}
                    <span className="font-semibold dark:text-slate-300 text-slate-700">"{board.name}"</span>?
                    <br />
                    This action cannot be undone.
                  </p>
                </div>
                <div className="flex items-center gap-3 w-full">
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 px-4 py-2 rounded-xl text-xs font-medium
                      dark:bg-slate-700 bg-slate-100
                      dark:text-slate-300 text-slate-600
                      hover:dark:bg-slate-600 hover:bg-slate-200
                      transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 px-4 py-2 rounded-xl text-xs font-medium
                      dark:bg-red-500/20 bg-red-50
                      dark:text-red-400 text-red-600
                      hover:dark:bg-red-500/30 hover:bg-red-100
                      border dark:border-red-500/30 border-red-200/80
                      transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </motion.div>
  )
}
