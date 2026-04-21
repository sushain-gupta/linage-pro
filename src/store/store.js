import { configureStore, combineReducers } from '@reduxjs/toolkit'
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist'
const storage = {
  getItem: (key) => Promise.resolve(localStorage.getItem(key)),
  setItem: (key, value) => Promise.resolve(localStorage.setItem(key, value)),
  removeItem: (key) => Promise.resolve(localStorage.removeItem(key)),
}
import { useDispatch, useSelector } from 'react-redux'

import boardsReducer from './boardSlice'
import chatsReducer from './chatSlice'
import playgroundReducer from './playgroundSlice'
import workspaceReducer from './workspaceSlice'
import apiReducer from './slices/apiSlice'
import { workspaceTrackingMiddleware } from './workspaceMiddleware'

const boardsPersistConfig = {
  key: 'lineage-pro-boards',
  storage,
}

const chatsPersistConfig = {
  key: 'lineage-pro-chats',
  storage,
}

const playgroundPersistConfig = {
  key: 'lineage-pro-playground',
  storage,
  whitelist: [
    'nodes',
    'edges',
    'customTemplates',
    'newEdgeDotted',
    'newEdgeType',
    'versionHistory',
    'lastSql',
    'lastLineage',
  ],
}

const rootReducer = combineReducers({
  boards: persistReducer(boardsPersistConfig, boardsReducer),
  chats: persistReducer(chatsPersistConfig, chatsReducer),
  playground: persistReducer(playgroundPersistConfig, playgroundReducer),
  workspace: workspaceReducer,
  api: apiReducer,
})

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }).concat(workspaceTrackingMiddleware),
})

export const persistor = persistStore(store)

export const useAppDispatch = () => useDispatch()
export const useAppSelector = useSelector
