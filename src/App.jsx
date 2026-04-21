import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import Navbar from './components/Navbar'
import HomePage from './features/home/HomePage'
import PlaygroundPage from './features/playground/PlaygroundPage'

const homeVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, scale: 1.08 },
}

const playgroundVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0, scale: 0.96 },
}

export default function App() {
  const location = useLocation()

  return (
    <div className="min-h-screen">
      <Toaster
        position="top-center"
        containerStyle={{ top: 64 }}
        toastOptions={{
          style: {
            background: '#1e293b',
            color: '#e2e8f0',
            fontSize: '13px',
            borderRadius: '12px',
            border: '1px solid rgba(51,65,85,0.6)',
            padding: '10px 16px',
          },
        }}
      />
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          <Route
            path="/"
            element={
              <motion.div
                variants={homeVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              >
                <Navbar />
                <main className="pt-14">
                  <HomePage />
                </main>
              </motion.div>
            }
          />
          <Route
            path="/playground/:id"
            element={
              <motion.div
                variants={playgroundVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
              >
                <PlaygroundPage />
              </motion.div>
            }
          />
        </Routes>
      </AnimatePresence>
    </div>
  )
}
