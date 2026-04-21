import { useEffect, useRef } from 'react'

/**
 * Center viewport on the first (leftmost root) node after initial load and layout stabilization.
 * Debounces 600ms after last node change to ensure re-layout + re-measure has settled.
 * Skips refocusing when only a few nodes were added/removed (e.g. add/duplicate).
 */
export function useInitialFocus(nodes, edges, reactFlowInstance) {
  const initialFocusDoneRef = useRef(null) // fingerprint of graph we already focused
  const focusTimerRef = useRef(null)

  useEffect(() => {
    if (nodes.length === 0) return
    const fingerprint = nodes.map((n) => n.id).sort().join(',')
    if (initialFocusDoneRef.current === fingerprint) return

    // Skip refocusing when only a few nodes were added/removed (e.g. add/duplicate).
    const prevIds = initialFocusDoneRef.current ? new Set(initialFocusDoneRef.current.split(',')) : null
    const currIds = new Set(fingerprint.split(','))
    if (prevIds) {
      const added = [...currIds].filter(id => !prevIds.has(id)).length
      const removed = [...prevIds].filter(id => !currIds.has(id)).length
      if (added + removed <= 3) {
        initialFocusDoneRef.current = fingerprint
        return
      }
    }

    // Clear any pending focus -- nodes are still changing
    clearTimeout(focusTimerRef.current)

    const allMeasured = nodes.every((n) => n.width && n.height)
    if (!allMeasured) return

    // Debounce: wait 600ms after last node change before focusing.
    focusTimerRef.current = setTimeout(() => {
      initialFocusDoneRef.current = fingerprint
      // Find root/source nodes (no incoming edges) and pick the leftmost one
      const targetIds = new Set(edges.map((e) => e.target))
      const roots = nodes.filter((n) => !targetIds.has(n.id))
      const candidates = roots.length > 0 ? roots : nodes
      // Pick the leftmost, break ties by topmost
      let target = candidates[0]
      for (const n of candidates) {
        if (n.position.x < target.position.x || (n.position.x === target.position.x && n.position.y < target.position.y)) {
          target = n
        }
      }
      const x = target.position.x + (target.width || 200) / 2
      const y = target.position.y + (target.height || 100) / 2
      reactFlowInstance.setCenter(x, y, { zoom: 0.85, duration: 400 })
    }, 600)

    return () => clearTimeout(focusTimerRef.current)
  }, [nodes, edges, reactFlowInstance])
}
