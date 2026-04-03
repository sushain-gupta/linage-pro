import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { motion } from 'framer-motion'
import useBoardStore from '../../store/useBoardStore'
import BoardCard from './BoardCard'
import EmptyState from '../../components/EmptyState'

export default function HomePage() {
  const boards = useBoardStore((s) => s.boards)
  const createBoard = useBoardStore((s) => s.createBoard)
  const navigate = useNavigate()

  const handleCreate = () => {
    const id = createBoard()
    navigate(`/playground/${id}`)
  }

  if (boards.length === 0) {
    return <EmptyState onAction={handleCreate} actionLabel="Create First Lineage" />
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold dark:text-slate-100 text-slate-900">
            Your Lineages
          </h1>
          <p className="text-sm dark:text-slate-400 text-slate-500 mt-1">
            {boards.length} board{boards.length !== 1 ? 's' : ''}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleCreate}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-white
            bg-gradient-to-r from-brand-500 to-brand-600
            hover:from-brand-600 hover:to-brand-700
            shadow-lg shadow-brand-500/25
            transition-all duration-200"
        >
          <Plus size={16} />
          New Lineage
        </motion.button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {boards.map((board, i) => (
          <BoardCard key={board.id} board={board} index={i} />
        ))}
      </div>
    </div>
  )
}
