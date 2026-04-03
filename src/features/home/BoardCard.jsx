import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { Trash2, GitBranch } from 'lucide-react'
import useBoardStore from '../../store/useBoardStore'

export default function BoardCard({ board, index }) {
  const navigate = useNavigate()
  const deleteBoard = useBoardStore((s) => s.deleteBoard)

  const nodeCount = board.nodes?.length || 0
  const edgeCount = board.edges?.length || 0
  const date = new Date(board.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })

  const handleDelete = (e) => {
    e.stopPropagation()
    if (window.confirm(`Delete "${board.name}"? This cannot be undone.`)) {
      deleteBoard(board.id)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      onClick={() => navigate(`/playground/${board.id}`)}
      className="group relative rounded-2xl p-5 cursor-pointer
        dark:bg-slate-800/50 bg-white/70
        border dark:border-slate-700/50 border-slate-200/80
        hover:dark:border-slate-600 hover:border-slate-300
        hover:dark:bg-slate-800/70 hover:bg-white/90
        backdrop-blur-sm shadow-sm hover:shadow-md
        transition-all duration-200"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500/20 to-brand-600/20
          dark:from-brand-500/10 dark:to-brand-600/10
          flex items-center justify-center">
          <GitBranch size={18} className="dark:text-brand-400 text-brand-600" />
        </div>
        <button
          onClick={handleDelete}
          className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100
            dark:text-slate-500 text-slate-400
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
      <p className="text-xs dark:text-slate-500 text-slate-400">
        {nodeCount} nodes · {edgeCount} edges
      </p>
      <p className="text-xs dark:text-slate-600 text-slate-400 mt-2">
        {date}
      </p>
    </motion.div>
  )
}
