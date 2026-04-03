import { create } from 'zustand'
import { applyNodeChanges, applyEdgeChanges, addEdge } from 'reactflow'

const MAX_HISTORY = 50

const usePlaygroundStore = create((set, get) => ({
  nodes: [],
  edges: [],
  selectedNodeId: null,
  selectedEdgeId: null,
  previewMode: false,
  previewNodeId: null,
  previewDirection: 'all',
  edgeDotted: false,
  edgeAnimated: false,
  edgeType: 'default',
  undoStack: [],
  redoStack: [],

  // --- Snapshot for undo/redo ---
  _pushUndo: () => {
    const { nodes, edges, undoStack } = get()
    const snapshot = { nodes: structuredClone(nodes), edges: structuredClone(edges) }
    set({
      undoStack: [...undoStack.slice(-MAX_HISTORY + 1), snapshot],
      redoStack: [],
    })
  },

  undo: () => {
    const { undoStack, nodes, edges } = get()
    if (undoStack.length === 0) return
    const prev = undoStack[undoStack.length - 1]
    set({
      undoStack: undoStack.slice(0, -1),
      redoStack: [...get().redoStack, { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
      nodes: prev.nodes,
      edges: prev.edges,
      selectedNodeId: null,
      selectedEdgeId: null,
    })
  },

  redo: () => {
    const { redoStack, nodes, edges } = get()
    if (redoStack.length === 0) return
    const next = redoStack[redoStack.length - 1]
    set({
      redoStack: redoStack.slice(0, -1),
      undoStack: [...get().undoStack, { nodes: structuredClone(nodes), edges: structuredClone(edges) }],
      nodes: next.nodes,
      edges: next.edges,
      selectedNodeId: null,
      selectedEdgeId: null,
    })
  },

  // --- Node operations ---
  addNode: (position) => {
    get()._pushUndo()
    const id = `node_${Date.now()}`
    const newNode = {
      id,
      type: 'custom',
      position: position || { x: 250, y: 150 },
      data: { label: 'New Node', color: '#64748b' },
    }
    set((s) => ({ nodes: [...s.nodes, newNode], selectedNodeId: id }))
    return id
  },

  deleteNode: (id) => {
    const nodeId = id || get().selectedNodeId
    if (!nodeId) return
    get()._pushUndo()
    set((s) => ({
      nodes: s.nodes.filter((n) => n.id !== nodeId),
      edges: s.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
      selectedNodeId: null,
    }))
  },

  deleteEdge: (id) => {
    const edgeId = id || get().selectedEdgeId
    if (!edgeId) return
    get()._pushUndo()
    set((s) => ({
      edges: s.edges.filter((e) => e.id !== edgeId),
      selectedEdgeId: null,
    }))
  },

  deleteSelected: () => {
    const { selectedNodeId, selectedEdgeId } = get()
    if (selectedNodeId) get().deleteNode(selectedNodeId)
    else if (selectedEdgeId) get().deleteEdge(selectedEdgeId)
  },

  updateNodeLabel: (id, label) => {
    get()._pushUndo()
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, label } } : n
      ),
    }))
  },

  duplicateNode: (id) => {
    const nodeId = id || get().selectedNodeId
    if (!nodeId) return
    const source = get().nodes.find((n) => n.id === nodeId)
    if (!source) return
    get()._pushUndo()
    const newId = `node_${Date.now()}`
    const newNode = {
      id: newId,
      type: source.type,
      position: { x: source.position.x + 30, y: source.position.y + 30 },
      data: { ...source.data },
    }
    set((s) => ({ nodes: [...s.nodes, newNode], selectedNodeId: newId }))
  },

  updateNodeColor: (id, color) => {
    get()._pushUndo()
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, color } } : n
      ),
    }))
  },

  // --- ReactFlow callbacks ---
  onNodesChange: (changes) => {
    set((s) => ({ nodes: applyNodeChanges(changes, s.nodes) }))
  },

  onEdgesChange: (changes) => {
    set((s) => ({ edges: applyEdgeChanges(changes, s.edges) }))
  },

  onConnect: (connection) => {
    get()._pushUndo()
    set((s) => ({
      edges: addEdge(
        {
          ...connection,
          type: 'default',
          animated: false,
          style: { strokeWidth: 2 },
        },
        s.edges
      ),
    }))
  },

  onNodeDragStart: () => {
    get()._pushUndo()
  },

  setSelectedNode: (id) => set({ selectedNodeId: id, selectedEdgeId: null }),
  setSelectedEdge: (id) => set({ selectedEdgeId: id, selectedNodeId: null }),
  clearSelection: () => set({ selectedNodeId: null, selectedEdgeId: null }),

  // --- Bulk operations ---
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  loadFromBoard: (nodes, edges) => {
    set({
      nodes: nodes || [],
      edges: edges || [],
      selectedNodeId: null,
      selectedEdgeId: null,
      undoStack: [],
      redoStack: [],
    })
  },

  replaceGraph: (nodes, edges) => {
    get()._pushUndo()
    set({
      nodes,
      edges,
      selectedNodeId: null,
      selectedEdgeId: null,
    })
  },

  togglePreviewMode: () => {
    const { previewMode } = get()
    set({ previewMode: !previewMode, previewNodeId: null, previewDirection: 'all' })
  },

  setPreviewNode: (nodeId) => {
    set({ previewNodeId: nodeId })
  },

  setPreviewDirection: (direction) => {
    set({ previewDirection: direction })
  },

  toggleEdgeDotted: () => {
    set((s) => ({ edgeDotted: !s.edgeDotted }))
  },

  toggleEdgeAnimated: () => {
    set((s) => ({ edgeAnimated: !s.edgeAnimated }))
  },

  toggleEdgeType: () => {
    set((s) => ({ edgeType: s.edgeType === 'default' ? 'smoothstep' : 'default' }))
  },
}))

export default usePlaygroundStore
