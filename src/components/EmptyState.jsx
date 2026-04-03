import { motion } from 'framer-motion'
import { GitBranch } from 'lucide-react'

export default function EmptyState({ onAction, actionLabel = 'Get Started' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="flex flex-col items-center justify-center py-24 px-6 text-center"
    >
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-500/20 to-brand-700/20
        dark:from-brand-500/10 dark:to-brand-700/10
        flex items-center justify-center mb-6">
        <GitBranch size={32} className="dark:text-brand-400 text-brand-600" />
      </div>
      <h2 className="text-xl font-semibold dark:text-slate-200 text-slate-800 mb-2">
        No lineage boards yet
      </h2>
      <p className="text-sm dark:text-slate-400 text-slate-500 mb-8 max-w-md">
        Create your first lineage board to start mapping data flows visually.
        Add nodes, connect them, or upload a CSV to auto-generate a graph.
      </p>
      <button
        onClick={onAction}
        className="px-5 py-2.5 rounded-xl text-sm font-medium text-white
          bg-gradient-to-r from-brand-500 to-brand-600
          hover:from-brand-600 hover:to-brand-700
          shadow-lg shadow-brand-500/25
          transition-all duration-200 active:scale-[0.98]"
      >
        {actionLabel}
      </button>
    </motion.div>
  )
}
