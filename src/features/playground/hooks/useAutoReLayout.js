import { useEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { reLayoutNodes } from '../../../store/playgroundSlice'
import { estimateNodeDimensions } from '../../../utils/autoLayout'

/**
 * Auto re-layout when measured node dimensions differ significantly from estimates.
 * After ReactFlow renders nodes and measures their DOM size, it updates node.width/height.
 * If any node's actual height exceeds the dagre estimate by >20px, we re-layout once.
 * Skip when only a small number of nodes changed (e.g. single add/duplicate) to avoid
 * disrupting manual placement.
 */
export function useAutoReLayout(nodes) {
  const dispatch = useDispatch()
  const layoutCorrectedForRef = useRef(null) // tracks which node-set we already corrected

  useEffect(() => {
    if (nodes.length === 0) return
    // Build a fingerprint from node IDs to detect new graphs
    const fingerprint = nodes.map((n) => n.id).sort().join(',')
    if (layoutCorrectedForRef.current === fingerprint) return // already corrected this graph

    // If only a few nodes were added/removed vs the previous fingerprint, skip correction.
    const prevIds = layoutCorrectedForRef.current ? new Set(layoutCorrectedForRef.current.split(',')) : null
    const currIds = new Set(fingerprint.split(','))
    if (prevIds) {
      const added = [...currIds].filter(id => !prevIds.has(id)).length
      const removed = [...prevIds].filter(id => !currIds.has(id)).length
      if (added + removed <= 3) {
        layoutCorrectedForRef.current = fingerprint
        return
      }
    }

    // Wait until all nodes have been measured by ReactFlow
    const allMeasured = nodes.every((n) => n.width && n.height)
    if (!allMeasured) return

    // Compare measured vs estimated heights
    const THRESHOLD = 20 // px difference that warrants re-layout
    let needsCorrection = false
    for (const node of nodes) {
      const est = estimateNodeDimensions(node)
      if (Math.abs(node.height - est.height) > THRESHOLD) {
        needsCorrection = true
        break
      }
    }

    layoutCorrectedForRef.current = fingerprint
    if (needsCorrection) {
      dispatch(reLayoutNodes({}))
    }
  }, [nodes, dispatch])
}
