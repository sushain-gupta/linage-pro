import { createSlice } from '@reduxjs/toolkit'

function generateId() {
  return (
    crypto.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
    })
  )
}

const boardSlice = createSlice({
  name: 'boards',
  initialState: {
    boards: [],
  },
  reducers: {
    createBoard: {
      reducer(state, action) {
        if (state.boards.some((b) => b.id === action.payload.id)) return
        state.boards.unshift(action.payload)
      },
      prepare(name, existingId, type) {
        const id = existingId ?? generateId()
        return {
          payload: {
            id,
            name: name || 'Untitled Lineage',
            type: type || 'task',
            createdAt: Date.now(),
            nodes: [],
            edges: [],
            lastSql: '',
            lastLineage: {},
            viewport: null,
            workspace: null,
          },
        }
      },
    },
    deleteBoard(state, action) {
      state.boards = state.boards.filter((b) => b.id !== action.payload)
    },
    renameBoard(state, action) {
      const { id, name } = action.payload
      const board = state.boards.find((b) => b.id === id)
      if (board) board.name = name
    },
    updateBoardData(state, action) {
      const { id, nodes, edges, lastSql, lastLineage, viewport, workspace } = action.payload
      const board = state.boards.find((b) => b.id === id)
      if (board) {
        board.nodes = nodes
        board.edges = edges
        if (lastSql != null) board.lastSql = lastSql
        if (lastLineage != null) board.lastLineage = lastLineage
        if (viewport != null) board.viewport = viewport
        if (workspace !== undefined) board.workspace = workspace
      }
    },
  },
})

export const { createBoard, deleteBoard, renameBoard, updateBoardData } = boardSlice.actions

export const selectBoards = (state) => state.boards.boards
export const selectBoardById = (id) => (state) => state.boards.boards.find((b) => b.id === id)

export default boardSlice.reducer
