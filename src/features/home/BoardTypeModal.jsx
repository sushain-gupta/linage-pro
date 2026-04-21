import { motion, AnimatePresence } from 'framer-motion'
import { X, ClipboardList, Wind } from 'lucide-react'
import { getAllDialectConfigs } from '../../config/sqlDialects'

const BOARD_TYPES = [
  {
    id: 'task',
    label: 'Task Board',
    icon: ClipboardList,
    description: 'Task management board. Track statuses, tags, and dependencies.',
    gradient: 'from-slate-500 to-slate-600',
    ring: 'ring-slate-400/40',
    iconColor: 'text-slate-400',
  },
  ...getAllDialectConfigs().map((d) => ({
    id: d.id,
    label: d.label,
    icon: d.icon,
    description: d.description,
    gradient: d.gradient,
    ring: d.ring,
    iconColor: d.iconColor,
  })),
  {
    id: 'airflow',
    label: 'Airflow',
    icon: Wind,
    description: 'Airflow DAG lineage. Tasks, operators, dependencies.',
    gradient: 'from-sky-500 to-sky-600',
    ring: 'ring-sky-400/40',
    iconColor: 'text-sky-400',
  },
]

export default function BoardTypeModal({ open, onClose, onSelect }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center
            bg-black/40 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-2xl mx-4 rounded-2xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-200
              shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b dark:border-slate-700 border-slate-200">
              <div>
                <h3 className="text-sm font-semibold dark:text-slate-200 text-slate-800">
                  New Lineage
                </h3>
                <p className="text-xs dark:text-slate-400 text-slate-500 mt-0.5">
                  Choose a board type
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-1 rounded-lg dark:text-slate-400 text-slate-500
                  hover:dark:bg-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Type cards */}
            <div className="p-5 grid grid-cols-3 gap-3">
              {BOARD_TYPES.map((bt) => (
                <motion.button
                  key={bt.id}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelect(bt.id)}
                  className="flex flex-col items-center gap-3 p-5 rounded-xl
                    dark:bg-slate-900/50 bg-slate-50
                    border dark:border-slate-700/50 border-slate-200
                    hover:dark:border-slate-600 hover:border-slate-300
                    hover:dark:bg-slate-900/80 hover:bg-slate-100
                    transition-all duration-200 cursor-pointer group"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${bt.gradient}
                    flex items-center justify-center shadow-lg
                    group-hover:ring-2 ${bt.ring} transition-all duration-200`}>
                    <bt.icon size={22} className="text-white" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold dark:text-slate-200 text-slate-800">
                      {bt.label}
                    </p>
                    <p className="text-[11px] dark:text-slate-400 text-slate-500 mt-1 leading-relaxed">
                      {bt.description}
                    </p>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export { BOARD_TYPES }
