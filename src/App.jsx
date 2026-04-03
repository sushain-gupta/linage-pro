import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import HomePage from './features/home/HomePage'
import PlaygroundPage from './features/playground/PlaygroundPage'

export default function App() {
  return (
    <div className="min-h-screen">
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Navbar />
              <main className="pt-14">
                <HomePage />
              </main>
            </>
          }
        />
        <Route path="/playground/:id" element={<PlaygroundPage />} />
      </Routes>
    </div>
  )
}
