import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const useBoardStore = create(
  persist(
    (set, get) => ({
      boards: [],

      createBoard: (name) => {
        const id = crypto.randomUUID()
        const board = {
          id,
          name: name || 'Untitled Lineage',
          createdAt: Date.now(),
          nodes: [],
          edges: [],
        }
        set((state) => ({ boards: [board, ...state.boards] }))
        return id
      },

      deleteBoard: (id) => {
        set((state) => ({ boards: state.boards.filter((b) => b.id !== id) }))
      },

      renameBoard: (id, name) => {
        set((state) => ({
          boards: state.boards.map((b) => (b.id === id ? { ...b, name } : b)),
        }))
      },

      updateBoardData: (id, nodes, edges) => {
        set((state) => ({
          boards: state.boards.map((b) =>
            b.id === id ? { ...b, nodes, edges } : b
          ),
        }))
      },

      getBoard: (id) => {
        return get().boards.find((b) => b.id === id)
      },
    }),
    {
      name: 'lineage-pro-boards',
    }
  )
)

export default useBoardStore
