import { markFileModified } from './workspaceSlice'

/**
 * Node-mutating action types from playgroundSlice that should trigger
 * workspace file modification tracking.
 */
const TRACKED_ACTIONS = new Set([
  'playground/updateNodeData',
  'playground/updateNodeLabel',
  'playground/renameColumnCascade',
  'playground/deleteNode',
  'playground/deleteSelected',
  'playground/updateNodeColor',
  'playground/updateSelectedNodesColor',
])

/**
 * Build a reverse map: nodeId → filePath from workspace files.
 */
function buildNodeToFileMap(files) {
  const map = {}
  for (const [path, meta] of Object.entries(files)) {
    for (const nid of meta.nodeIds || []) {
      map[nid] = path
    }
  }
  return map
}

/**
 * Extract affected node IDs from the action payload.
 */
function getAffectedNodeIds(action, stateBefore) {
  const type = action.type
  const payload = action.payload

  switch (type) {
    case 'playground/updateNodeData':
      return payload?.nodeId ? [payload.nodeId] : []

    case 'playground/updateNodeLabel':
      return payload?.id ? [payload.id] : []

    case 'playground/renameColumnCascade':
      return payload?.sourceNodeId ? [payload.sourceNodeId] : []

    case 'playground/deleteNode':
      // payload is the node ID, or falls back to first selected
      return payload ? [payload] : stateBefore.playground.selectedNodeIds.slice(0, 1)

    case 'playground/deleteSelected':
      return [...(stateBefore.playground.selectedNodeIds || [])]

    case 'playground/updateNodeColor': {
      // updateNodeColor affects the first selected node
      const sel = stateBefore.playground.selectedNodeIds
      return sel.length > 0 ? [sel[0]] : []
    }

    case 'playground/updateSelectedNodesColor':
      return [...(stateBefore.playground.selectedNodeIds || [])]

    default:
      return []
  }
}

/**
 * Redux middleware that auto-detects when workspace file nodes are modified
 * and dispatches markFileModified for the affected files.
 */
export const workspaceTrackingMiddleware = (store) => (next) => (action) => {
  if (!TRACKED_ACTIONS.has(action.type)) {
    return next(action)
  }

  const stateBefore = store.getState()
  const ws = stateBefore.workspace

  // Skip if no workspace is active
  if (!ws.active || Object.keys(ws.files).length === 0) {
    return next(action)
  }

  const affectedNodeIds = getAffectedNodeIds(action, stateBefore)

  // Execute the action first
  const result = next(action)

  // Now mark affected files as modified
  if (affectedNodeIds.length > 0) {
    const nodeToFile = buildNodeToFileMap(ws.files)
    const affectedFiles = new Set()
    for (const nid of affectedNodeIds) {
      const filePath = nodeToFile[nid]
      if (filePath && !ws.files[filePath]?.modified) {
        affectedFiles.add(filePath)
      }
    }
    for (const filePath of affectedFiles) {
      store.dispatch(markFileModified(filePath))
    }
  }

  return result
}
