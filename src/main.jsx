import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { PersistGate } from 'redux-persist/integration/react'
import { MotionConfig } from 'framer-motion'
import { store, persistor } from './store/store'
import { ThemeProvider } from './hooks/useTheme'
import App from './App'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <MotionConfig transition={{ type: 'spring', damping: 28, stiffness: 300 }}>
          <BrowserRouter>
            <ThemeProvider>
              <App />
            </ThemeProvider>
          </BrowserRouter>
        </MotionConfig>
      </PersistGate>
    </Provider>
  </StrictMode>,
)
