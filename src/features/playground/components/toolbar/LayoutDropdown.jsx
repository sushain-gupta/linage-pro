import { useDispatch } from 'react-redux'
import { useReactFlow } from 'reactflow'
import { motion, AnimatePresence } from 'framer-motion'
import { LayoutGrid } from 'lucide-react'
import { reLayoutNodes } from '../../../../store/playgroundSlice'

const LAYOUT_OPTIONS = [
  { key: 'lr-center', label: 'Left → Right (center)', direction: 'LR' },
  { key: 'lr-top',    label: 'Left → Right (top)',    direction: 'LR', align: 'UL' },
  { key: 'tb-center', label: 'Top → Bottom (center)', direction: 'TB' },
  { key: 'tb-left',   label: 'Top → Bottom (left)',   direction: 'TB', align: 'UL' },
  { key: 'rl-center', label: 'Right → Left (center)', direction: 'RL' },
  { key: 'bt-center', label: 'Bottom → Top (center)', direction: 'BT' },
]

export default function LayoutDropdown({ open, onToggle, onClose, nodeCount, ToolbarButton }) {
  const dispatch = useDispatch()
  const reactFlowInstance = useReactFlow()

  return (
    <div className="relative">
      <ToolbarButton
        icon={LayoutGrid}
        label="Auto Layout"
        onClick={onToggle}
        disabled={nodeCount === 0}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0
              min-w-[180px] py-1 rounded-xl
              dark:bg-slate-800 bg-white
              border dark:border-slate-700 border-slate-300/70
              shadow-xl shadow-slate-300/30 dark:shadow-xl dark:shadow-black/30 backdrop-blur-xl"
          >
            {LAYOUT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => {
                  dispatch(reLayoutNodes({ direction: opt.direction, align: opt.align }))
                  setTimeout(() => reactFlowInstance.fitView({ padding: 0.3 }), 50)
                  onClose()
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs
                  dark:text-slate-300 text-slate-600
                  hover:dark:bg-slate-700/50 hover:bg-slate-100
                  transition-colors cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
