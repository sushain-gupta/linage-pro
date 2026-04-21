import { useDispatch } from 'react-redux'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play,
  Eye,
  ArrowRight,
  ArrowLeft,
  GitFork,
  Activity,
} from 'lucide-react'
import {
  togglePreviewMode,
  setPreviewDirection,
  togglePreviewAnimate,
} from '../../../../store/playgroundSlice'

const DIRECTION_OPTIONS = [
  { value: 'downstream', icon: ArrowRight, tip: 'Downstream' },
  { value: 'upstream', icon: ArrowLeft, tip: 'Upstream' },
  { value: 'all', icon: GitFork, tip: 'All' },
]

export default function PreviewModeControls({
  previewMode,
  previewDirectionVal,
  previewAnimateVal,
  ToolbarButton,
}) {
  const dispatch = useDispatch()

  return (
    <div data-tour="preview-mode" className="flex items-center gap-0.5">
      <ToolbarButton
        icon={previewMode ? Eye : Play}
        label={previewMode ? 'Exit Preview' : 'Preview Mode'}
        onClick={() => dispatch(togglePreviewMode())}
        active={previewMode}
      />

      <AnimatePresence>
        {previewMode && (
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-0.5 ml-0.5 px-1 py-0.5 rounded-lg overflow-hidden
              dark:bg-slate-900/60 bg-slate-100/80"
          >
            {DIRECTION_OPTIONS.map(({ value, icon: Icon, tip }) => (
              <button
                key={value}
                title={tip}
                onClick={() => dispatch(setPreviewDirection(value))}
                className={`p-1.5 rounded-md transition-all duration-150 cursor-pointer
                  ${previewDirectionVal === value
                    ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600'
                    : 'dark:text-slate-500 text-slate-500 hover:dark:text-slate-300 hover:text-slate-600'
                  }`}
              >
                <Icon size={13} />
              </button>
            ))}
            <div className="w-px h-4 dark:bg-slate-700 bg-slate-300 mx-0.5" />
            <button
              title="Animate Flow"
              onClick={() => dispatch(togglePreviewAnimate())}
              className={`p-1.5 rounded-md transition-all duration-150 cursor-pointer
                ${previewAnimateVal
                  ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600'
                  : 'dark:text-slate-500 text-slate-500 hover:dark:text-slate-300 hover:text-slate-600'
                }`}
            >
              <Activity size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
