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

function freshSession() {
  return { id: generateId(), title: 'New Chat', messages: [], createdAt: Date.now() }
}

const chatSlice = createSlice({
  name: 'chats',
  initialState: {
    boardChats: {},
  },
  reducers: {
    getOrCreateBoardChats(state, action) {
      const boardId = action.payload
      const current = state.boardChats[boardId]
      if (current && current.sessions.length > 0) return
      const session = freshSession()
      state.boardChats[boardId] = { sessions: [session], activeSessionId: session.id }
    },

    createSession: {
      reducer(state, action) {
        const { boardId, session } = action.payload
        const board = state.boardChats[boardId] || { sessions: [], activeSessionId: null }
        board.sessions.unshift(session)
        board.activeSessionId = session.id
        state.boardChats[boardId] = board
      },
      prepare(boardId) {
        const session = freshSession()
        return { payload: { boardId, session } }
      },
    },

    setActiveSession(state, action) {
      const { boardId, sessionId } = action.payload
      const board = state.boardChats[boardId]
      if (board) board.activeSessionId = sessionId
    },

    addMessage(state, action) {
      const { boardId, sessionId, role, content } = action.payload
      const board = state.boardChats[boardId]
      if (!board) return
      const sess = board.sessions.find((s) => s.id === sessionId)
      if (!sess) return
      sess.messages.push({ role, content })
      if (sess.title === 'New Chat' && role === 'user') {
        sess.title = content.slice(0, 40) + (content.length > 40 ? '...' : '')
      }
    },

    editMessage(state, action) {
      const { boardId, sessionId, messageIndex, newContent } = action.payload
      const board = state.boardChats[boardId]
      if (!board) return
      const sess = board.sessions.find((s) => s.id === sessionId)
      if (!sess) return
      sess.messages[messageIndex].content = newContent
      sess.messages.length = messageIndex + 1
    },

    deleteSession(state, action) {
      const { boardId, sessionId } = action.payload
      const board = state.boardChats[boardId]
      if (!board) return
      const remaining = board.sessions.filter((s) => s.id !== sessionId)
      if (remaining.length === 0) {
        const fresh = freshSession()
        state.boardChats[boardId] = { sessions: [fresh], activeSessionId: fresh.id }
      } else {
        const newActive = board.activeSessionId === sessionId ? remaining[0].id : board.activeSessionId
        state.boardChats[boardId] = { sessions: remaining, activeSessionId: newActive }
      }
    },
  },
})

export const {
  getOrCreateBoardChats,
  createSession,
  setActiveSession,
  addMessage,
  editMessage,
  deleteSession,
} = chatSlice.actions

// --- Selectors ---
export const selectBoardChats = (boardId) => (state) => state.chats.boardChats[boardId]
export const selectSessions = (boardId) => (state) => {
  const board = state.chats.boardChats[boardId]
  return board ? board.sessions : []
}
export const selectActiveSession = (boardId) => (state) => {
  const board = state.chats.boardChats[boardId]
  if (!board) return null
  return board.sessions.find((s) => s.id === board.activeSessionId) || null
}
export const selectPreviousSessionsSummary = (boardId, excludeSessionId) => (state) => {
  const board = state.chats.boardChats[boardId]
  if (!board) return ''
  const parts = []
  for (const sess of board.sessions) {
    if (sess.id === excludeSessionId || sess.messages.length === 0) continue
    const recent = sess.messages.slice(-4)
    const lines = recent.map((m) => `${m.role}: ${m.content.slice(0, 200)}`).join('\n')
    parts.push(`[Previous chat "${sess.title}"]:\n${lines}`)
  }
  return parts.join('\n\n')
}

export default chatSlice.reducer
