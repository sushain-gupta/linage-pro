import { createSlice } from '@reduxjs/toolkit'

/**
 * Build per-file node/edge snapshots from the full graph.
 * Each snapshot stores the nodes belonging to that file (by nodeIds)
 * and the edges connecting those nodes.
 */
function buildFileSnapshots(files, nodes, edges) {
  const snapshots = {}
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  for (const [path, meta] of Object.entries(files)) {
    const fileNodeIds = new Set(meta.nodeIds || [])
    if (fileNodeIds.size === 0) {
      snapshots[path] = { nodes: [], edges: [] }
      continue
    }
    const fileNodes = []
    for (const nid of fileNodeIds) {
      const node = nodeMap.get(nid)
      if (node) fileNodes.push(JSON.parse(JSON.stringify(node)))
    }
    const fileEdges = edges
      .filter((e) => fileNodeIds.has(e.source) && fileNodeIds.has(e.target))
      .map((e) => JSON.parse(JSON.stringify(e)))
    snapshots[path] = { nodes: fileNodes, edges: fileEdges }
  }
  return snapshots
}

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState: {
    /** Whether a workspace has been loaded */
    active: false,
    /** Board ID this workspace belongs to (for persistence) */
    boardId: null,
    /** { [relativePath]: { content, nodeIds, error, modified } } */
    files: {},
    /** { [relativePath]: [depPath, ...] } */
    dependencies: {},
    /** Currently selected file path in the tree (null = show all) */
    selectedFile: null,
    /** Expanded folder paths in the tree */
    expandedFolders: [],
    /** File path being impact-analyzed (null = no impact analysis active) */
    impactSourceFile: null,
    /** Per-file baseline snapshots for reset: { [path]: { nodes, edges } } */
    nodeSnapshots: {},
  },
  reducers: {
    /** Load a parsed workspace response from the backend */
    loadWorkspace(state, action) {
      const { files, dependencies, originalFiles, boardId } = action.payload
      state.active = true
      state.boardId = boardId || null
      state.files = {}
      for (const [path, meta] of Object.entries(files)) {
        state.files[path] = {
          content: originalFiles?.[path] ?? '',
          nodeIds: meta.nodeIds || [],
          error: meta.error || null,
          modified: false,
        }
      }
      state.dependencies = dependencies || {}
      state.selectedFile = null
      state.expandedFolders = []
      state.impactSourceFile = null
    },

    /** Select a file in the tree to highlight its nodes */
    selectFile(state, action) {
      state.selectedFile = action.payload
    },

    /** Toggle a folder's expanded state */
    toggleFolder(state, action) {
      const folder = action.payload
      const idx = state.expandedFolders.indexOf(folder)
      if (idx >= 0) {
        state.expandedFolders.splice(idx, 1)
      } else {
        state.expandedFolders.push(folder)
      }
    },

    /** Mark a file as modified (after user edits nodes from that file) */
    markFileModified(state, action) {
      const path = action.payload
      if (state.files[path]) {
        state.files[path].modified = true
      }
    },

    /** Reset modification flag for a file */
    clearFileModified(state, action) {
      const path = action.payload
      if (state.files[path]) {
        state.files[path].modified = false
      }
    },

    /** Capture per-file node/edge snapshots as baseline for reset.
     *  Dispatched from the component after processJsonData + replaceGraph. */
    setNodeSnapshots(state, action) {
      const { nodes, edges } = action.payload
      state.nodeSnapshots = buildFileSnapshots(state.files, nodes, edges)
    },

    /** Save a single file: clear modified flag + update snapshot baseline.
     *  Payload: { path, nodes, edges } — nodes/edges are current playground state. */
    saveWorkspaceFile(state, action) {
      const { path, nodes, edges } = action.payload
      if (!state.files[path]) return
      state.files[path].modified = false
      // Rebuild snapshot for just this file
      const fileNodeIds = new Set(state.files[path].nodeIds || [])
      const nodeMap = new Map(nodes.map((n) => [n.id, n]))
      const fileNodes = []
      for (const nid of fileNodeIds) {
        const node = nodeMap.get(nid)
        if (node) fileNodes.push(JSON.parse(JSON.stringify(node)))
      }
      const fileEdges = nodes.length > 0
        ? edges
            .filter((e) => fileNodeIds.has(e.source) && fileNodeIds.has(e.target))
            .map((e) => JSON.parse(JSON.stringify(e)))
        : []
      state.nodeSnapshots[path] = { nodes: fileNodes, edges: fileEdges }
    },

    /** Save all modified files: clear all modified flags + update all snapshots.
     *  Payload: { nodes, edges } — current playground state. */
    saveAllWorkspaceFiles(state, action) {
      const { nodes, edges } = action.payload
      for (const path of Object.keys(state.files)) {
        state.files[path].modified = false
      }
      state.nodeSnapshots = buildFileSnapshots(state.files, nodes, edges)
    },

    /** Set or clear the impact analysis source file */
    setImpactSource(state, action) {
      state.impactSourceFile = action.payload
    },

    /** Close the workspace and reset state */
    closeWorkspace(state) {
      state.active = false
      state.boardId = null
      state.files = {}
      state.dependencies = {}
      state.selectedFile = null
      state.expandedFolders = []
      state.impactSourceFile = null
      state.nodeSnapshots = {}
    },

    /** Restore workspace from saved board data */
    restoreWorkspace(state, action) {
      const ws = action.payload
      if (!ws) return
      state.active = ws.active ?? false
      state.boardId = ws.boardId ?? null
      state.files = ws.files ?? {}
      state.dependencies = ws.dependencies ?? {}
      state.selectedFile = ws.selectedFile ?? null
      state.expandedFolders = ws.expandedFolders ?? []
      state.impactSourceFile = ws.impactSourceFile ?? null
      state.nodeSnapshots = ws.nodeSnapshots ?? {}
    },

    /** Remove a file from the workspace */
    removeWorkspaceFile(state, action) {
      const path = action.payload
      if (!state.files[path]) return
      delete state.files[path]
      delete state.nodeSnapshots[path]
      // Remove from dependencies (both as key and as a dep value)
      delete state.dependencies[path]
      for (const [key, deps] of Object.entries(state.dependencies)) {
        state.dependencies[key] = deps.filter((d) => d !== path)
      }
      // Clear selection / impact if it was this file
      if (state.selectedFile === path) state.selectedFile = null
      if (state.impactSourceFile === path) state.impactSourceFile = null
      // Close workspace entirely if no files remain
      if (Object.keys(state.files).length === 0) {
        state.active = false
        state.boardId = null
        state.dependencies = {}
        state.expandedFolders = []
      }
    },

    /** Rename (or move) a file within the workspace.
     *  Payload: { oldPath, newPath }
     *  Returns false (no-op) if newPath already exists. */
    renameWorkspaceFile(state, action) {
      const { oldPath, newPath } = action.payload
      if (!state.files[oldPath] || oldPath === newPath) return
      // Block if destination already exists
      if (state.files[newPath]) return
      // Move file entry
      state.files[newPath] = { ...state.files[oldPath] }
      delete state.files[oldPath]
      // Move snapshot
      if (state.nodeSnapshots[oldPath]) {
        state.nodeSnapshots[newPath] = state.nodeSnapshots[oldPath]
        delete state.nodeSnapshots[oldPath]
      }
      // Update dependencies map — rename key + update values
      if (state.dependencies[oldPath]) {
        state.dependencies[newPath] = state.dependencies[oldPath]
        delete state.dependencies[oldPath]
      }
      for (const [key, deps] of Object.entries(state.dependencies)) {
        state.dependencies[key] = deps.map((d) => (d === oldPath ? newPath : d))
      }
      // Update selectedFile
      if (state.selectedFile === oldPath) state.selectedFile = newPath
      // Update expandedFolders (for folder renames, update prefixes)
      state.expandedFolders = state.expandedFolders.map((f) =>
        f === oldPath ? newPath : f.startsWith(oldPath + '/') ? newPath + f.slice(oldPath.length) : f
      )
      // Update impactSourceFile
      if (state.impactSourceFile === oldPath) state.impactSourceFile = newPath
    },

    /** Add new files to an existing workspace (merge) */
    addWorkspaceFiles(state, action) {
      const { files, dependencies, originalFiles } = action.payload
      for (const [path, meta] of Object.entries(files)) {
        state.files[path] = {
          content: originalFiles?.[path] ?? '',
          nodeIds: meta.nodeIds || [],
          error: meta.error || null,
          modified: false,
        }
      }
      // Merge dependencies
      for (const [path, deps] of Object.entries(dependencies || {})) {
        state.dependencies[path] = deps
      }
    },
  },
})

export const {
  loadWorkspace,
  selectFile,
  toggleFolder,
  markFileModified,
  clearFileModified,
  setNodeSnapshots,
  saveWorkspaceFile,
  saveAllWorkspaceFiles,
  setImpactSource,
  closeWorkspace,
  restoreWorkspace,
  removeWorkspaceFile,
  renameWorkspaceFile,
  addWorkspaceFiles,
} = workspaceSlice.actions

export const selectWorkspaceActive = (state) => state.workspace.active
export const selectWorkspaceBoardId = (state) => state.workspace.boardId
export const selectWorkspaceFiles = (state) => state.workspace.files
export const selectWorkspaceDependencies = (state) => state.workspace.dependencies
export const selectSelectedFile = (state) => state.workspace.selectedFile
export const selectExpandedFolders = (state) => state.workspace.expandedFolders
export const selectImpactSourceFile = (state) => state.workspace.impactSourceFile
export const selectNodeSnapshots = (state) => state.workspace.nodeSnapshots

/**
 * Build a reverse dependency map: { path => [paths that depend on it] }
 * (Forward deps: A depends on B. Reverse: B is depended on by A.)
 */
export function buildReverseDeps(dependencies) {
  const reverse = {}
  for (const [file, deps] of Object.entries(dependencies)) {
    for (const dep of deps) {
      if (!reverse[dep]) reverse[dep] = []
      reverse[dep].push(file)
    }
  }
  return reverse
}

/**
 * Compute all transitively impacted files from a source file.
 * Walks the reverse dependency graph (files that depend on the source, transitively).
 * Returns { impactedFiles: Set<path>, directFiles: Set<path> }
 */
export function computeImpactedFiles(sourceFile, dependencies) {
  if (!sourceFile) return { impactedFiles: new Set(), directFiles: new Set() }
  const reverse = buildReverseDeps(dependencies)
  const directFiles = new Set(reverse[sourceFile] || [])
  const impactedFiles = new Set()
  const queue = [sourceFile]
  const visited = new Set([sourceFile])
  while (queue.length > 0) {
    const current = queue.shift()
    const dependents = reverse[current] || []
    for (const dep of dependents) {
      if (!visited.has(dep)) {
        visited.add(dep)
        impactedFiles.add(dep)
        queue.push(dep)
      }
    }
  }
  return { impactedFiles, directFiles }
}

export default workspaceSlice.reducer
