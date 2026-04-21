import { useMemo, useCallback, useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSelector, useDispatch } from 'react-redux'
import { useReactFlow } from 'reactflow'
import {
  selectWorkspaceActive,
  selectWorkspaceFiles,
  selectWorkspaceDependencies,
  selectSelectedFile,
  selectExpandedFolders,
  selectImpactSourceFile,
  selectNodeSnapshots,
  selectFile,
  toggleFolder,
  closeWorkspace,
  setImpactSource,
  saveWorkspaceFile,
  saveAllWorkspaceFiles,
  clearFileModified,
  removeWorkspaceFile,
  renameWorkspaceFile,
  loadWorkspace,
  setNodeSnapshots,
  selectWorkspaceBoardId,
  buildReverseDeps,
  computeImpactedFiles,
} from '../../store/workspaceSlice'
import {
  selectNodes,
  selectEdges,
  selectSelectedNodeIds,
  restoreFileNodes,
  removeFileNodes,
  replaceGraph,
  setLastSql,
  setLastLineage,
} from '../../store/playgroundSlice'
import { getFileChangeSummary } from '../../utils/diffUtils'
import { autoLayout, layoutEdgeHandles } from '../../utils/autoLayout'
import { getDialectConfig } from '../../config/sqlDialects'
import { uploadAirflow, uploadWorkspace } from '../../store/thunks/parserThunks'
import toast from 'react-hot-toast'
import {
  FolderOpen,
  AlertTriangle,
  Zap,
  ArrowUpRight,
  ArrowDownLeft,
  XCircle,
  Save,
  RotateCcw,
  Upload,
  Loader2,
} from 'lucide-react'
import { buildTree } from './utils/workspaceHelpers'
import TreeItem from './components/workspace/TreeItem'
import TablesPanel from './components/workspace/TablesPanel'
import HistoryPanel from './components/workspace/HistoryPanel'
import { ContextMenuPortal, RenameErrorPortal, DuplicateMoveDialog } from './components/workspace/WorkspacePortals'

export default function WorkspaceFileTree({ visible = true, onExportFile, onViewDiff, boardType, activeTab = 'workspace' }) {
  const dispatch = useDispatch()
  const reactFlowInstance = useReactFlow()
  const active = useSelector(selectWorkspaceActive)
  const files = useSelector(selectWorkspaceFiles)
  const dependencies = useSelector(selectWorkspaceDependencies)
  const selectedFile = useSelector(selectSelectedFile)
  const expandedFolders = useSelector(selectExpandedFolders)
  const impactSource = useSelector(selectImpactSourceFile)
  const graphNodes = useSelector(selectNodes)
  const graphEdges = useSelector(selectEdges)
  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const nodeSnapshots = useSelector(selectNodeSnapshots)
  const workspaceBoardId = useSelector(selectWorkspaceBoardId)
  const [confirmReset, setConfirmReset] = useState(null) // path being confirmed
  const [addingFiles, setAddingFiles] = useState(false)
  const fileInputRef = useRef(null)
  const addFolderInputRef = useRef(null)
  const emptyFileInputRef = useRef(null)
  const folderInputRef = useRef(null)
  const [uploadDragOver, setUploadDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)

  const isAirflow = boardType === 'airflow'
  const fileExt = isAirflow ? '.py' : '.sql'
  const fileLabel = isAirflow ? 'DAG scripts' : 'SQL files'

  // Context menu state
  const [contextMenu, setContextMenu] = useState(null) // { x, y, path, type, modified }
  const contextMenuRef = useRef(null)

  // Rename state
  const [renamingPath, setRenamingPath] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState(null)

  // Drag-to-move state
  const [dragPath, setDragPath] = useState(null)
  const [dropTarget, setDropTarget] = useState(null) // folder path or '' for root
  const [duplicateMove, setDuplicateMove] = useState(null) // { oldPath, newPath } pending confirmation

  const tree = useMemo(() => buildTree(files), [files])

  const fileCount = Object.keys(files).length
  const errorCount = Object.values(files).filter((f) => f.error).length
  const modifiedCount = Object.values(files).filter((f) => f.modified).length

  // Reverse deps: who depends on each file
  const reverseDeps = useMemo(() => buildReverseDeps(dependencies), [dependencies])

  // Impact analysis results
  const { impactedFiles, directFiles } = useMemo(
    () => computeImpactedFiles(impactSource, dependencies),
    [impactSource, dependencies]
  )

  // Change summaries for modified files (line-level +/- counts)
  const changeSummaries = useMemo(() => {
    const summaries = {}
    for (const [path, meta] of Object.entries(files)) {
      if (!meta.modified) continue
      const summary = getFileChangeSummary(meta, graphNodes, graphEdges, boardType)
      if (summary) summaries[path] = summary
    }
    return summaries
  }, [files, graphNodes, graphEdges, boardType])

  // Dependency info for selected file
  const selectedFileDeps = useMemo(() => {
    if (!selectedFile) return null
    const dependsOn = dependencies[selectedFile] || []
    const usedBy = reverseDeps[selectedFile] || []
    return { dependsOn, usedBy }
  }, [selectedFile, dependencies, reverseDeps])

  const [parsingFile, setParsingFile] = useState(null) // path of file currently being parsed (airflow)

  // Parse a single airflow DAG file via /upload-airflow, map nodes/edges, layout, and replace canvas.
  // Reused by handleInitialUpload (first file) and handleSelectFile (click-to-replace).
  const parseAndDisplayAirflowFile = useCallback(async (path, content) => {
    const formData = new FormData()
    formData.append('file', new File([content], path, { type: 'text/plain' }))
    const data = await dispatch(uploadAirflow(formData)).unwrap()
    if (data.error) throw new Error(data.error)
    if (!data.nodes || data.nodes.length === 0) {
      throw new Error('No tasks found — make sure the file contains Airflow operator definitions')
    }

    // Map nodes with airflow-specific fields
    const mappedNodes = (data.nodes || []).map((n) => ({
      id: n.id,
      type: 'custom',
      position: n.position || { x: 0, y: 0 },
      data: {
        label: n.label || n.data?.label || n.id,
        color: n.color || n.data?.color || '#64748b',
        nodeType: n.type || n.data?.nodeType || 'airflow',
        objectType: n.data?.objectType || 'TABLE',
        columns: n.data?.columns || [],
        availableColumns: n.data?.availableColumns || [],
        selectedColumns: n.data?.selectedColumns || [],
        groupBy: n.data?.groupBy || [],
        where: n.data?.where || null,
        having: n.data?.having || '',
        orderBy: n.data?.orderBy || [],
        limit: n.data?.limit ?? null,
        distinct: n.data?.distinct || false,
        columnTypes: n.data?.columnTypes || {},
        expressions: n.data?.expressions || [],
        subtype: n.data?.subtype || null,
        cteName: n.data?.cteName || null,
        sourceTable: n.data?.sourceTable || null,
        alias: n.data?.alias || null,
        joins: n.data?.joins || [],
        joinConditions: n.data?.joinConditions || [],
        visibleFields: n.data?.visibleFields || [],
        aiDescription: n.data?.aiDescription || '',
        // Airflow-specific fields
        operatorType: n.data?.operatorType || null,
        params: n.data?.params || null,
        triggerRule: n.data?.triggerRule || null,
        pool: n.data?.pool || null,
        retries: n.data?.retries ?? null,
        taskGroup: n.data?.taskGroup || null,
        varName: n.data?.varName || null,
        executionTimeout: n.data?.executionTimeout || null,
      },
    }))
    const mappedEdges = (data.edges || []).map((edge, i) => ({
      id: edge.id || `e-${edge.source}-${edge.target}-${i}`,
      source: edge.source,
      target: edge.target,
      type: edge.type || 'default',
      style: { strokeWidth: 2 },
      data: {
        dotted: edge.data?.dotted || false,
        type: edge.data?.type || 'default',
        joinType: edge.data?.joinType || '',
        joinConditions: edge.data?.joinConditions || [],
        showAnnotation: edge.data?.showAnnotation || false,
        setOperation: edge.data?.setOperation || '',
      },
    }))

    // Position-aware coloring: start = green, end = red, orphan = amber
    if (mappedNodes.length > 1 && mappedNodes.some((n) => n.data.nodeType === 'airflow')) {
      const targets = new Set(mappedEdges.map((e) => e.target))
      const sources = new Set(mappedEdges.map((e) => e.source))
      for (const n of mappedNodes) {
        if (n.data.nodeType !== 'airflow') continue
        const isRoot = !targets.has(n.id)
        const isLeaf = !sources.has(n.id)
        if (isRoot && isLeaf) {
          n.data.color = '#f59e0b' // amber-500 (orphan — no edges)
          n.data.positionTag = 'orphan'
          n.data.isOrphan = true
        } else if (isRoot && !isLeaf) {
          n.data.color = '#22c55e' // green-500 (start)
          n.data.positionTag = 'start'
        } else if (isLeaf && !isRoot) {
          n.data.color = '#ef4444' // red-500 (end)
          n.data.positionTag = 'end'
        }
      }
    }

    // Mark incoming edges as dotted when target node has a non-default trigger rule
    const nodeMap = new Map(mappedNodes.map((n) => [n.id, n]))
    for (const e of mappedEdges) {
      const target = nodeMap.get(e.target)
      const tr = target?.data?.triggerRule || ''
      if (tr && !tr.toLowerCase().includes('all_success')) {
        e.data = { ...e.data, dotted: true }
      }
    }

    const finalNodes = autoLayout(mappedNodes, mappedEdges, 'LR', { align: 'UL' })
    const finalEdges = layoutEdgeHandles(mappedEdges, 'LR')
    dispatch(replaceGraph({ nodes: finalNodes, edges: finalEdges }))
    dispatch(setLastSql(content))
    dispatch(setLastLineage(data))

    // Focus on start node or leftmost
    if (finalNodes.length > 0) {
      const start = finalNodes.find((n) => n.data?.positionTag === 'start')
        || finalNodes.reduce((left, n) => (n.position.x < left.position.x ? n : left), finalNodes[0])
      setTimeout(() => {
        reactFlowInstance.setCenter(
          start.position.x + 144,
          start.position.y + 50,
          { zoom: 0.85, duration: 400 }
        )
      }, 60)
    }

    return { nodes: finalNodes, edges: finalEdges }
  }, [dispatch, reactFlowInstance])

  const handleSelectFile = useCallback(async (path) => {
    dispatch(selectFile(path))

    if (isAirflow) {
      // Airflow: parse the clicked file and replace canvas
      const fileEntry = files[path]
      if (!fileEntry?.content) {
        toast.error('File content not found — try re-uploading')
        return
      }
      setParsingFile(path)
      try {
        await parseAndDisplayAirflowFile(path, fileEntry.content)
      } catch (err) {
        toast.error(err.message || 'Failed to parse DAG')
      } finally {
        setParsingFile(null)
      }
      return
    }

    // SQL: fly the canvas to the selected file's nodes
    const fileEntry = files[path]
    if (!fileEntry?.nodeIds?.length) return
    const nodeIdSet = new Set(fileEntry.nodeIds)
    const fileNodes = graphNodes.filter((n) => nodeIdSet.has(n.id))
    if (fileNodes.length === 0) return

    // Compute bounding box of the file's nodes
    const PADDING = 60
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
    for (const n of fileNodes) {
      const w = n.width || 288
      const h = n.height || 100
      if (n.position.x < minX) minX = n.position.x
      if (n.position.y < minY) minY = n.position.y
      if (n.position.x + w > maxX) maxX = n.position.x + w
      if (n.position.y + h > maxY) maxY = n.position.y + h
    }

    setTimeout(() => {
      reactFlowInstance.fitBounds(
        { x: minX - PADDING, y: minY - PADDING, width: maxX - minX + PADDING * 2, height: maxY - minY + PADDING * 2 },
        { duration: 400 }
      )
    }, 50)
  }, [dispatch, files, graphNodes, reactFlowInstance, isAirflow, parseAndDisplayAirflowFile])

  const handleToggleFolder = useCallback((path) => {
    dispatch(toggleFolder(path))
  }, [dispatch])

  const handleClose = useCallback(() => {
    dispatch(closeWorkspace())
  }, [dispatch])

  const handleAnalyzeImpact = useCallback(() => {
    if (!selectedFile) return
    // Toggle: if same file is already being analyzed, clear it
    dispatch(setImpactSource(impactSource === selectedFile ? null : selectedFile))
  }, [dispatch, selectedFile, impactSource])

  const handleClearImpact = useCallback(() => {
    dispatch(setImpactSource(null))
  }, [dispatch])

  const handleSaveFile = useCallback((path) => {
    dispatch(saveWorkspaceFile({ path, nodes: graphNodes, edges: graphEdges }))
  }, [dispatch, graphNodes, graphEdges])

  const handleSaveAll = useCallback(() => {
    dispatch(saveAllWorkspaceFiles({ nodes: graphNodes, edges: graphEdges }))
  }, [dispatch, graphNodes, graphEdges])

  const handleResetFile = useCallback((path) => {
    const snapshot = nodeSnapshots[path]
    const fileNodeIds = files[path]?.nodeIds || []
    if (!snapshot || fileNodeIds.length === 0) return
    dispatch(restoreFileNodes({
      nodeIds: fileNodeIds,
      snapshotNodes: snapshot.nodes,
      snapshotEdges: snapshot.edges,
    }))
    dispatch(clearFileModified(path))
    setConfirmReset(null)
  }, [dispatch, nodeSnapshots, files])


  const handleAddFiles = useCallback(async (e) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    // Filter to matching file type only
    const newFiles = []
    for (const file of fileList) {
      const name = (file.webkitRelativePath || file.name).toLowerCase()
      if (name.endsWith(fileExt)) {
        newFiles.push({ path: file.webkitRelativePath || file.name, file })
      }
    }
    if (newFiles.length === 0) {
      toast.error(`No ${fileExt} files selected`)
      return
    }
    // Check for duplicates
    const dupes = newFiles.filter((f) => files[f.path])
    if (dupes.length === newFiles.length) {
      toast.error('All selected files already exist in the workspace')
      e.target.value = ''
      return
    }
    setAddingFiles(true)
    try {
      if (isAirflow) {
        // Airflow: just add files to workspace state (no combined re-parse)
        const mergedFiles = { ...files }
        const addedPaths = []
        for (const { path, file } of newFiles) {
          if (files[path]) continue // skip duplicates
          const content = await file.text()
          mergedFiles[path] = { content, nodeIds: [], error: null }
          addedPaths.push(path)
        }
        if (addedPaths.length === 0) {
          toast.error('All selected files already exist in the workspace')
          return
        }
        dispatch(loadWorkspace({
          files: Object.fromEntries(
            Object.entries(mergedFiles).map(([p, meta]) => [p, {
              nodeIds: meta.nodeIds || [],
              error: meta.error || null,
            }])
          ),
          dependencies: {},
          originalFiles: Object.fromEntries(
            Object.entries(mergedFiles).map(([p, meta]) => [p, meta.content || ''])
          ),
          boardId: workspaceBoardId,
        }))
        // Auto-select first new file and parse it
        const firstNew = addedPaths[0]
        dispatch(selectFile(firstNew))
        setParsingFile(firstNew)
        try {
          await parseAndDisplayAirflowFile(firstNew, mergedFiles[firstNew].content)
        } catch (err) {
          toast.error(err.message || 'Failed to parse DAG')
        } finally {
          setParsingFile(null)
        }
        toast.success(`Added ${addedPaths.length} DAG file${addedPaths.length !== 1 ? 's' : ''} to workspace`)
      } else {
        // SQL: Build FormData with ALL files: existing content + new files
        const formData = new FormData()
        const allOriginalFiles = {}
        // Existing files: use stored content
        for (const [path, meta] of Object.entries(files)) {
          const content = meta.content || ''
          formData.append('files', new File([content], path, { type: 'text/plain' }))
          allOriginalFiles[path] = content
        }
        // New files: read and append
        for (const { path, file } of newFiles) {
          if (files[path]) continue // skip duplicates
          const content = await file.text()
          formData.append('files', new File([content], path, { type: 'text/plain' }))
          allOriginalFiles[path] = content
        }
        const dialect = getDialectConfig(boardType).sqlDialect
        const data = await dispatch(uploadWorkspace({ formData, dialect })).unwrap()
        if (data.error) throw new Error(data.error)
        // Map nodes and edges (same as WorkspaceUploadModal.processJsonData)
        const mappedNodes = (data.nodes || []).map((n) => ({
          id: n.id,
          type: 'custom',
          position: n.position || { x: 0, y: 0 },
          data: {
            label: n.label || n.data?.label || n.id,
            color: n.color || n.data?.color || '#64748b',
            nodeType: n.type || n.data?.nodeType || 'table',
            objectType: n.data?.objectType || 'TABLE',
            columns: n.data?.columns || [],
            availableColumns: n.data?.availableColumns || [],
            selectedColumns: n.data?.selectedColumns || [],
            groupBy: n.data?.groupBy || [],
            where: n.data?.where || null,
            having: n.data?.having || '',
            orderBy: n.data?.orderBy || [],
            limit: n.data?.limit ?? null,
            distinct: n.data?.distinct || false,
            columnTypes: n.data?.columnTypes || {},
            expressions: n.data?.expressions || [],
            subtype: n.data?.subtype || null,
            cteName: n.data?.cteName || null,
            targetTable: n.data?.targetTable || null,
            sourceTable: n.data?.sourceTable || null,
            stmtType: n.data?.stmtType || null,
            alias: n.data?.alias || null,
            joins: n.data?.joins || [],
            joinConditions: n.data?.joinConditions || [],
            visibleFields: n.data?.visibleFields || [],
            aiDescription: n.data?.aiDescription || '',
            sourceFile: n.data?.sourceFile || null,
            sourceFiles: n.data?.sourceFiles || [],
            role: n.data?.role || null,
          },
        }))
        const mappedEdges = (data.edges || []).map((edge, i) => ({
          id: edge.id || `e-${edge.source}-${edge.target}-${i}`,
          source: edge.source,
          target: edge.target,
          type: edge.type || 'default',
          style: { strokeWidth: 2 },
          data: {
            dotted: edge.data?.dotted || false,
            type: edge.data?.type || 'default',
            joinType: edge.data?.joinType || '',
            joinConditions: edge.data?.joinConditions || [],
            showAnnotation: edge.data?.showAnnotation || false,
            setOperation: edge.data?.setOperation || '',
          },
        }))
        const finalNodes = autoLayout(mappedNodes, mappedEdges, 'LR')
        const finalEdges = layoutEdgeHandles(mappedEdges, 'LR')
        dispatch(replaceGraph({ nodes: finalNodes, edges: finalEdges }))
        // Combined SQL for AI context
        const combinedSql = Object.entries(allOriginalFiles)
          .map(([path, sql]) => `-- ${path}\n${sql}`)
          .join('\n\n')
        dispatch(setLastSql(combinedSql))
        dispatch(setLastLineage(data))
        dispatch(loadWorkspace({
          files: data.files,
          dependencies: data.dependencies,
          originalFiles: allOriginalFiles,
          boardId: workspaceBoardId,
        }))
        dispatch(setNodeSnapshots({ nodes: finalNodes, edges: finalEdges }))
        const addedCount = newFiles.filter((f) => !files[f.path]).length
        toast.success(`Added ${addedCount} file${addedCount !== 1 ? 's' : ''} to workspace`)
      }
    } catch (err) {
      toast.error(err.message || 'Failed to add files')
    } finally {
      setAddingFiles(false)
      e.target.value = ''
    }
  }, [files, boardType, dispatch, workspaceBoardId, isAirflow, parseAndDisplayAirflowFile])

  // --- Initial workspace upload (empty state) ---
  const collectFilesFromEntry = useCallback((entry, results, onDone) => {
    if (entry.isFile) {
      entry.file((file) => {
        const path = entry.fullPath?.replace(/^\//, '') || file.name
        if (path.toLowerCase().endsWith(fileExt)) {
          results.push({ path, file })
        }
        onDone()
      })
    } else if (entry.isDirectory) {
      const reader = entry.createReader()
      reader.readEntries((entries) => {
        let pending = entries.length
        if (pending === 0) { onDone(); return }
        for (const child of entries) {
          collectFilesFromEntry(child, results, () => {
            pending--
            if (pending === 0) onDone()
          })
        }
      })
    } else {
      onDone()
    }
  }, [fileExt])

  const handleInitialUpload = useCallback(async (sqlFiles) => {
    if (sqlFiles.length === 0) {
      setUploadError(`No ${fileExt} files found`)
      return
    }
    setUploading(true)
    setUploadError(null)
    try {
      // Read all file contents
      const originalFiles = {}
      for (const { path, file } of sqlFiles) {
        originalFiles[path] = await file.text()
      }

      if (isAirflow) {
        // Airflow: store all files in workspace, parse + display the first one
        const workspaceFiles = {}
        for (const [path, content] of Object.entries(originalFiles)) {
          workspaceFiles[path] = { content, nodeIds: [], error: null }
        }
        dispatch(loadWorkspace({
          files: workspaceFiles,
          dependencies: {},
          originalFiles,
          boardId: workspaceBoardId || undefined,
        }))

        // Parse the first file and display its lineage
        const firstPath = sqlFiles[0].path
        dispatch(selectFile(firstPath))
        await parseAndDisplayAirflowFile(firstPath, originalFiles[firstPath])

        toast.success(`Loaded ${sqlFiles.length} DAG script${sqlFiles.length !== 1 ? 's' : ''}`)
      } else {
        // SQL: combined workspace upload
        const formData = new FormData()
        for (const [path, content] of Object.entries(originalFiles)) {
          formData.append('files', new File([content], path, { type: 'text/plain' }))
        }
        const dialect = getDialectConfig(boardType).sqlDialect
        const data = await dispatch(uploadWorkspace({ formData, dialect })).unwrap()
        if (data.error) throw new Error(data.error)

        // Map nodes/edges
        const mappedNodes = (data.nodes || []).map((n) => ({
          id: n.id,
          type: 'custom',
          position: n.position || { x: 0, y: 0 },
          data: {
            label: n.label || n.data?.label || n.id,
            color: n.color || n.data?.color || '#64748b',
            nodeType: n.type || n.data?.nodeType || 'table',
            objectType: n.data?.objectType || 'TABLE',
            columns: n.data?.columns || [],
            availableColumns: n.data?.availableColumns || [],
            selectedColumns: n.data?.selectedColumns || [],
            groupBy: n.data?.groupBy || [],
            where: n.data?.where || null,
            having: n.data?.having || '',
            orderBy: n.data?.orderBy || [],
            limit: n.data?.limit ?? null,
            distinct: n.data?.distinct || false,
            columnTypes: n.data?.columnTypes || {},
            expressions: n.data?.expressions || [],
            subtype: n.data?.subtype || null,
            cteName: n.data?.cteName || null,
            targetTable: n.data?.targetTable || null,
            sourceTable: n.data?.sourceTable || null,
            stmtType: n.data?.stmtType || null,
            alias: n.data?.alias || null,
            joins: n.data?.joins || [],
            joinConditions: n.data?.joinConditions || [],
            visibleFields: n.data?.visibleFields || [],
            aiDescription: n.data?.aiDescription || '',
            sourceFile: n.data?.sourceFile || null,
            sourceFiles: n.data?.sourceFiles || [],
            role: n.data?.role || null,
          },
        }))
        const mappedEdges = (data.edges || []).map((edge, i) => ({
          id: edge.id || `e-${edge.source}-${edge.target}-${i}`,
          source: edge.source,
          target: edge.target,
          type: edge.type || 'default',
          style: { strokeWidth: 2 },
          data: {
            dotted: edge.data?.dotted || false,
            type: edge.data?.type || 'default',
            joinType: edge.data?.joinType || '',
            joinConditions: edge.data?.joinConditions || [],
            showAnnotation: edge.data?.showAnnotation || false,
            setOperation: edge.data?.setOperation || '',
          },
        }))
        const finalNodes = autoLayout(mappedNodes, mappedEdges, 'LR')
        const finalEdges = layoutEdgeHandles(mappedEdges, 'LR')
        dispatch(replaceGraph({ nodes: finalNodes, edges: finalEdges }))
        dispatch(setNodeSnapshots({ nodes: finalNodes, edges: finalEdges }))

        const combinedSql = Object.entries(originalFiles)
          .map(([path, sql]) => `-- ${path}\n${sql}`)
          .join('\n\n')
        dispatch(setLastSql(combinedSql))
        dispatch(setLastLineage(data))
        dispatch(loadWorkspace({
          files: data.files,
          dependencies: data.dependencies,
          originalFiles,
          boardId: workspaceBoardId || undefined,
        }))

        // Report file errors as warnings
        const errorFiles = Object.entries(data.files || {}).filter(([, m]) => m.error)
        if (errorFiles.length > 0) {
          toast(`${errorFiles.length} file(s) had parse errors`, { icon: '⚠️' })
        }
        toast.success(`Loaded ${sqlFiles.length} file${sqlFiles.length !== 1 ? 's' : ''}`)

        // Focus on leftmost node
        if (finalNodes.length > 0) {
          const start = finalNodes.find((n) => n.data?.positionTag === 'start')
            || finalNodes.reduce((left, n) => (n.position.x < left.position.x ? n : left), finalNodes[0])
          setTimeout(() => {
            reactFlowInstance.setCenter(
              start.position.x + 144,
              start.position.y + 50,
              { zoom: 0.85, duration: 400 }
            )
          }, 60)
        }
      }
    } catch (err) {
      const isNetworkError = err instanceof TypeError || err.message === 'Failed to fetch'
      if (isNetworkError) {
        setUploadError('Server is not reachable — please make sure the backend is running')
      } else {
        setUploadError(err.message)
      }
    } finally {
      setUploading(false)
    }
  }, [boardType, isAirflow, fileExt, dispatch, workspaceBoardId, reactFlowInstance, parseAndDisplayAirflowFile])

  const handleEmptyDrop = useCallback((e) => {
    e.preventDefault()
    setUploadDragOver(false)
    const items = e.dataTransfer?.items
    if (!items || items.length === 0) {
      // Fallback to files
      if (e.dataTransfer.files?.length) {
        const sqlFiles = []
        for (const file of e.dataTransfer.files) {
          const name = file.name.toLowerCase()
          if (name.endsWith(fileExt)) {
            sqlFiles.push({ path: file.name, file })
          }
        }
        handleInitialUpload(sqlFiles)
      }
      return
    }
    const results = []
    let pending = items.length
    for (const item of items) {
      const entry = item.webkitGetAsEntry?.()
      if (entry) {
        collectFilesFromEntry(entry, results, () => {
          pending--
          if (pending === 0) {
            handleInitialUpload(results.sort((a, b) => a.path.localeCompare(b.path)))
          }
        })
      } else {
        pending--
        if (pending === 0 && results.length > 0) {
          handleInitialUpload(results.sort((a, b) => a.path.localeCompare(b.path)))
        }
      }
    }
  }, [handleInitialUpload, collectFilesFromEntry])

  const handleEmptyBrowseFiles = useCallback((e) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    const sqlFiles = []
    for (const file of fileList) {
      const name = file.name.toLowerCase()
      if (name.endsWith(fileExt)) {
        sqlFiles.push({ path: file.name, file })
      }
    }
    handleInitialUpload(sqlFiles)
    e.target.value = ''
  }, [handleInitialUpload, fileExt])

  const handleEmptyBrowseFolder = useCallback((e) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return
    const sqlFiles = []
    for (const file of fileList) {
      const name = (file.webkitRelativePath || file.name).toLowerCase()
      if (name.endsWith(fileExt)) {
        sqlFiles.push({ path: file.webkitRelativePath || file.name, file })
      }
    }
    handleInitialUpload(sqlFiles.sort((a, b) => a.path.localeCompare(b.path)))
    e.target.value = ''
  }, [handleInitialUpload, fileExt])

  // --- Context menu handlers ---
  const handleContextMenu = useCallback((menu) => {
    setContextMenu(menu)
    setRenamingPath(null) // close any active rename
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  // Close context menu on click outside, Escape, or scroll
  useEffect(() => {
    if (!contextMenu) return
    const handleClick = (e) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        setContextMenu(null)
      }
    }
    const handleKey = (e) => { if (e.key === 'Escape') setContextMenu(null) }
    const handleScroll = () => setContextMenu(null)
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [contextMenu])

  // Context menu actions
  const handleCtxRename = useCallback(() => {
    if (!contextMenu) return
    const { path, type } = contextMenu
    // Extract just the name (file name or folder name)
    const parts = path.split('/')
    const name = parts[parts.length - 1]
    setRenamingPath(path)
    setRenameValue(name)
    setRenameError(null)
    setContextMenu(null)
  }, [contextMenu])

  /** Return node IDs that are exclusive to the given paths (not referenced by any surviving file). */
  const getExclusiveNodeIds = useCallback((pathsToDelete) => {
    const deleteSet = new Set(pathsToDelete)
    const deletedNodeIds = new Set()
    const survivingNodeIds = new Set()
    for (const [fp, meta] of Object.entries(files)) {
      const ids = meta?.nodeIds || []
      if (deleteSet.has(fp)) {
        ids.forEach((id) => deletedNodeIds.add(id))
      } else {
        ids.forEach((id) => survivingNodeIds.add(id))
      }
    }
    return [...deletedNodeIds].filter((id) => !survivingNodeIds.has(id))
  }, [files])

  const handleCtxDelete = useCallback(() => {
    if (!contextMenu) return
    const { path, type } = contextMenu
    setContextMenu(null)
    if (type === 'folder') {
      // Delete all files inside this folder
      const folderPrefix = path + '/'
      const filesToDelete = Object.keys(files).filter((f) => f === path || f.startsWith(folderPrefix))
      const exclusiveIds = getExclusiveNodeIds(filesToDelete)
      if (exclusiveIds.length > 0) dispatch(removeFileNodes({ nodeIds: exclusiveIds }))
      for (const fp of filesToDelete) {
        dispatch(removeWorkspaceFile(fp))
      }
      if (filesToDelete.length > 0) toast.success(`Deleted ${filesToDelete.length} file(s)`)
    } else {
      const exclusiveIds = getExclusiveNodeIds([path])
      if (exclusiveIds.length > 0) dispatch(removeFileNodes({ nodeIds: exclusiveIds }))
      dispatch(removeWorkspaceFile(path))
      toast.success('File deleted')
    }
  }, [contextMenu, files, dispatch, getExclusiveNodeIds])

  const handleCtxExport = useCallback(() => {
    if (!contextMenu) return
    const { path } = contextMenu
    setContextMenu(null)
    onExportFile?.(path)
  }, [contextMenu, onExportFile])

  const handleCtxViewDiff = useCallback(() => {
    if (!contextMenu) return
    const { path } = contextMenu
    setContextMenu(null)
    onViewDiff?.(path)
  }, [contextMenu, onViewDiff])

  // --- Rename handlers ---
  const handleRenameCommit = useCallback(() => {
    if (!renamingPath) return
    const trimmed = renameValue.trim()
    if (!trimmed) {
      setRenamingPath(null)
      setRenameError(null)
      return
    }
    // Compute the new full path
    const parts = renamingPath.split('/')
    parts[parts.length - 1] = trimmed
    const newPath = parts.join('/')

    if (newPath === renamingPath) {
      setRenamingPath(null)
      setRenameError(null)
      return
    }

    // Check for folder rename — need to check if it's a folder type
    const isFolder = !files[renamingPath]
    if (isFolder) {
      // Folder rename: check if any target paths already exist
      const oldPrefix = renamingPath + '/'
      const newPrefix = newPath + '/'
      const conflicting = Object.keys(files).filter((f) =>
        f.startsWith(newPrefix) || f === newPath
      )
      if (conflicting.length > 0) {
        setRenameError('A folder or file with that name already exists')
        return
      }
      // Rename all files under this folder
      const filesToRename = Object.keys(files).filter((f) => f.startsWith(oldPrefix))
      for (const fp of filesToRename) {
        const renamedPath = newPrefix + fp.slice(oldPrefix.length)
        dispatch(renameWorkspaceFile({ oldPath: fp, newPath: renamedPath }))
      }
      toast.success('Folder renamed')
    } else {
      // File rename: check if destination exists
      if (files[newPath]) {
        setRenameError('A file with that name already exists')
        return
      }
      dispatch(renameWorkspaceFile({ oldPath: renamingPath, newPath }))
      toast.success('File renamed')
    }
    setRenamingPath(null)
    setRenameError(null)
  }, [renamingPath, renameValue, files, dispatch])

  const handleRenameCancel = useCallback(() => {
    setRenamingPath(null)
    setRenameValue('')
    setRenameError(null)
  }, [])

  // --- Drag-to-move handlers ---
  const handleDragStart = useCallback((path) => {
    setDragPath(path)
  }, [])

  const handleDragEnd = useCallback(() => {
    setDragPath(null)
    setDropTarget(null)
  }, [])

  const handleDropOnFolder = useCallback((folderPath) => {
    if (!dragPath || dragPath === folderPath) return
    const fileName = dragPath.split('/').pop()
    const newPath = folderPath ? `${folderPath}/${fileName}` : fileName
    if (newPath === dragPath) { setDragPath(null); setDropTarget(null); return }
    if (files[newPath]) {
      // Duplicate — show confirmation dialog
      setDuplicateMove({ oldPath: dragPath, newPath })
    } else {
      dispatch(renameWorkspaceFile({ oldPath: dragPath, newPath }))
      toast.success(`Moved to ${folderPath || 'root'}`)
    }
    setDragPath(null)
    setDropTarget(null)
  }, [dragPath, files, dispatch])

  const handleDuplicateReplace = useCallback(() => {
    if (!duplicateMove) return
    const { oldPath, newPath } = duplicateMove
    // Remove only nodes exclusive to the file being replaced (not shared with surviving files)
    const exclusiveIds = getExclusiveNodeIds([newPath])
    if (exclusiveIds.length > 0) dispatch(removeFileNodes({ nodeIds: exclusiveIds }))
    dispatch(removeWorkspaceFile(newPath))
    // Now rename the dragged file
    dispatch(renameWorkspaceFile({ oldPath, newPath }))
    toast.success('File replaced')
    setDuplicateMove(null)
  }, [duplicateMove, files, dispatch, getExclusiveNodeIds])

  const handleDuplicateCancel = useCallback(() => {
    setDuplicateMove(null)
  }, [])

  const open = (visible && activeTab === 'workspace') || activeTab === 'history' || activeTab === 'tables'

  return (
    <>
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ x: '-100%', opacity: 0.5 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '-100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 30, stiffness: 400 }}
          className="fixed top-14 left-8 bottom-0 w-70 z-40 flex flex-col
            dark:bg-slate-900/95 bg-white/95
            border-r dark:border-slate-700/50 border-slate-300/70
            backdrop-blur-xl shadow-2xl shadow-slate-300/40 dark:shadow-2xl dark:shadow-black/30"
        >
          {activeTab === 'history' ? (
            <HistoryPanel />
          ) : activeTab === 'tables' ? (
            <TablesPanel nodes={graphNodes} edges={graphEdges} boardType={boardType} />
          ) : (
            <>
              {/* Workspace Header */}
              <div className="flex items-center justify-between px-3 py-3
                border-b dark:border-slate-700/40 border-slate-200/80">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 block leading-tight">
                      Workspace
                    </span>
                    <span className="text-[10px] dark:text-slate-500 text-slate-500 leading-none">
                      {fileCount} file{fileCount !== 1 ? 's' : ''}
                      {errorCount > 0 && ` · ${errorCount} error${errorCount !== 1 ? 's' : ''}`}
                      {modifiedCount > 0 && (
                        <span className="text-amber-400"> · {modifiedCount} modified</span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={addingFiles}
                    className="p-1.5 rounded-lg dark:text-slate-400 text-slate-500
                      hover:dark:bg-slate-700 hover:bg-slate-100
                      hover:dark:text-slate-200 hover:text-slate-700
                      transition-colors cursor-pointer disabled:opacity-50"
                    title="Add files to workspace"
                  >
                    {addingFiles ? (
                      <Upload className="w-3.5 h-3.5 animate-pulse" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={fileExt}
                    multiple
                    className="hidden"
                    onChange={handleAddFiles}
                  />
                  <button
                    onClick={() => addFolderInputRef.current?.click()}
                    disabled={addingFiles}
                    className="p-1.5 rounded-lg dark:text-slate-400 text-slate-500
                      hover:dark:bg-slate-700 hover:bg-slate-100
                      hover:dark:text-slate-200 hover:text-slate-700
                      transition-colors cursor-pointer disabled:opacity-50"
                    title="Add folder to workspace"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={addFolderInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleAddFiles}
                    webkitdirectory=""
                    directory=""
                  />
                  {!isAirflow && modifiedCount > 0 && (
                    <button
                      onClick={handleSaveAll}
                      className="p-1.5 rounded-lg text-emerald-400
                        hover:dark:bg-slate-700 hover:bg-slate-100
                        transition-colors cursor-pointer"
                      title={`Save all (${modifiedCount} modified)`}
                    >
                      <Save className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isAirflow && impactSource && (
                    <button
                      onClick={handleClearImpact}
                      className="p-1.5 rounded-lg text-amber-400
                        hover:dark:bg-slate-700 hover:bg-slate-100
                        transition-colors"
                      title="Clear impact analysis"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Impact analysis banner */}
              {!isAirflow && impactSource && (
                <div className="px-3 py-2 border-b dark:border-slate-700/30 border-slate-200/60
                  bg-amber-500/5">
                  <div className="flex items-center gap-1.5 text-[10px] text-amber-400 font-medium">
                    <Zap className="w-3 h-3" />
                    <span>Impact Analysis</span>
                    <span className="ml-auto text-amber-400/70">
                      {impactedFiles.size} file{impactedFiles.size !== 1 ? 's' : ''} affected
                    </span>
                  </div>
                </div>
              )}

              {/* File tree */}
              <div
                className="flex-1 overflow-y-auto py-2 px-1"
                onDragOver={(e) => {
                  if (!dragPath) return
                  e.preventDefault()
                  setDropTarget('')
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  handleDropOnFolder('')
                }}
              >
                {tree.map((item) => (
                  <TreeItem
                    key={item.path}
                    item={item}
                    depth={0}
                    selectedFile={selectedFile}
                    expandedFolders={expandedFolders}
                    onSelectFile={handleSelectFile}
                    onToggleFolder={handleToggleFolder}
                    impactSource={impactSource}
                    impactedFiles={impactedFiles}
                    directFiles={directFiles}
                    changeSummaries={changeSummaries}
                    onContextMenu={handleContextMenu}
                    renamingPath={renamingPath}
                    renameValue={renameValue}
                    onRenameChange={setRenameValue}
                    onRenameCommit={handleRenameCommit}
                    onRenameCancel={handleRenameCancel}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    dragPath={dragPath}
                    dropTarget={dropTarget}
                    onDropOnFolder={handleDropOnFolder}
                    onSetDropTarget={setDropTarget}
                    parsingFile={parsingFile}
                  />
                ))}
              </div>

              {/* Selected file info + dependency section */}
              {selectedFile && files[selectedFile] && (
                <div className="border-t dark:border-slate-700/40 border-slate-200/80">
                  {/* File path + error + node count */}
                  <div className="px-3 py-2">
                    <p className="text-[10px] dark:text-slate-500 text-slate-500 truncate">
                      {selectedFile}
                    </p>
                    {files[selectedFile].error && (
                      <p className="text-[10px] text-red-400 mt-0.5 truncate">
                        {files[selectedFile].error}
                      </p>
                    )}
                    {!isAirflow && files[selectedFile].nodeIds?.length > 0 && (
                      <p className="text-[10px] dark:text-slate-500 text-slate-500 mt-0.5">
                        {files[selectedFile].nodeIds.length} node{files[selectedFile].nodeIds.length !== 1 ? 's' : ''}
                        {changeSummaries[selectedFile] && (
                          <span className="ml-1.5">
                            {changeSummaries[selectedFile].added > 0 && (
                              <span className="text-green-400">+{changeSummaries[selectedFile].added}</span>
                            )}
                            {changeSummaries[selectedFile].added > 0 && changeSummaries[selectedFile].removed > 0 && (
                              <span className="text-slate-600"> / </span>
                            )}
                            {changeSummaries[selectedFile].removed > 0 && (
                              <span className="text-red-400">-{changeSummaries[selectedFile].removed}</span>
                            )}
                            <span className="text-slate-600"> lines</span>
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Dependencies section (SQL only) */}
                  {!isAirflow && selectedFileDeps && (selectedFileDeps.dependsOn.length > 0 || selectedFileDeps.usedBy.length > 0) && (
                    <div className="px-3 py-2 border-t dark:border-slate-700/30 border-slate-200/60">
                      {selectedFileDeps.dependsOn.length > 0 && (
                        <div className="mb-1.5">
                          <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium mb-0.5">
                            <ArrowUpRight className="w-2.5 h-2.5" />
                            Depends on
                          </div>
                          {selectedFileDeps.dependsOn.map((dep) => (
                            <button
                              key={dep}
                              onClick={() => handleSelectFile(dep)}
                              className="block w-full text-left text-[10px] text-blue-400/80 hover:text-blue-300
                                truncate pl-3.5 py-0.5 rounded hover:bg-slate-700/30 transition-colors cursor-pointer"
                            >
                              {dep.split('/').pop()}
                            </button>
                          ))}
                        </div>
                      )}
                      {selectedFileDeps.usedBy.length > 0 && (
                        <div>
                          <div className="flex items-center gap-1 text-[10px] text-slate-500 font-medium mb-0.5">
                            <ArrowDownLeft className="w-2.5 h-2.5" />
                            Used by
                          </div>
                          {selectedFileDeps.usedBy.map((dep) => (
                            <button
                              key={dep}
                              onClick={() => handleSelectFile(dep)}
                              className="block w-full text-left text-[10px] text-amber-400/80 hover:text-amber-300
                                truncate pl-3.5 py-0.5 rounded hover:bg-slate-700/30 transition-colors cursor-pointer"
                            >
                              {dep.split('/').pop()}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Analyze Impact button (SQL only) */}
                  {!isAirflow && (
                  <div className="px-3 py-2 border-t dark:border-slate-700/30 border-slate-200/60">
                    <button
                      onClick={handleAnalyzeImpact}
                      className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium
                        transition-colors cursor-pointer ${
                          impactSource === selectedFile
                            ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                            : 'bg-slate-700/50 text-slate-300 hover:bg-slate-700/70'
                        }`}
                    >
                      <Zap className="w-3 h-3" />
                      {impactSource === selectedFile ? 'Clear Impact Analysis' : 'Analyze Impact'}
                    </button>
                  </div>
                  )}

                  {/* Save / Reset buttons (SQL only, visible when file is modified) */}
                  {!isAirflow && files[selectedFile]?.modified && (
                    <div className="px-3 py-2 border-t dark:border-slate-700/30 border-slate-200/60">
                      {confirmReset === selectedFile ? (
                        <div className="flex flex-col gap-1.5">
                          <p className="text-[10px] text-amber-400 text-center">
                            Reset to original? Unsaved changes will be lost.
                          </p>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleResetFile(selectedFile)}
                              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium
                                bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmReset(null)}
                              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium
                                bg-slate-700/50 text-slate-300 hover:bg-slate-700/70 transition-colors cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
          ) : fileCount === 0 ? (
            <>
              {/* Empty state — inline upload zone */}
              <div className="flex items-center justify-between px-3 py-3
                border-b dark:border-slate-700/40 border-slate-200/80">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-6 h-6 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <span className="text-sm font-semibold dark:text-slate-200 text-slate-800 leading-tight">
                    Workspace
                  </span>
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center px-4">
                <div
                  onDragOver={(e) => { e.preventDefault(); setUploadDragOver(true) }}
                  onDragLeave={() => setUploadDragOver(false)}
                  onDrop={handleEmptyDrop}
                  className={`w-full border-2 border-dashed rounded-lg p-6 text-center transition-all ${
                    uploadDragOver
                      ? 'border-blue-400 bg-blue-400/10'
                      : 'border-slate-600 hover:border-slate-500'
                  }`}
                >
                  {uploading ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
                      <p className="text-xs text-slate-400">Parsing {fileLabel}...</p>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-6 h-6 mx-auto mb-2 text-slate-500" />
                      <p className="text-xs text-slate-300 font-medium">
                        Drop {fileLabel} or folder here
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1">
                        All {fileExt} files will be parsed into a lineage graph
                      </p>
                      <div className="flex items-center justify-center gap-2 mt-3">
                        <button
                          onClick={() => emptyFileInputRef.current?.click()}
                          className="px-3 py-1.5 text-[11px] font-medium rounded-md cursor-pointer
                            bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                        >
                          Browse Files
                        </button>
                        <button
                          onClick={() => folderInputRef.current?.click()}
                          className="px-3 py-1.5 text-[11px] font-medium rounded-md cursor-pointer
                            bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
                        >
                          Browse Folder
                        </button>
                      </div>
                      <input
                        ref={emptyFileInputRef}
                        type="file"
                    accept={fileExt}
                        multiple
                        className="hidden"
                        onChange={handleEmptyBrowseFiles}
                      />
                      <input
                        ref={folderInputRef}
                        type="file"
                        className="hidden"
                        webkitdirectory=""
                        directory=""
                        multiple
                        onChange={handleEmptyBrowseFolder}
                      />
                    </>
                  )}
                </div>
                {uploadError && (
                  <div className="flex items-start gap-2 mt-3 p-2 bg-red-500/10 border border-red-500/20 rounded-lg w-full">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                    <p className="text-[10px] text-red-300">{uploadError}</p>
                  </div>
                )}
              </div>
            </>
          ) : (
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => handleSaveFile(selectedFile)}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium
                              bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 transition-colors cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            Save
                          </button>
                          <button
                            onClick={() => setConfirmReset(selectedFile)}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium
                              bg-slate-700/50 text-slate-300 hover:bg-slate-700/70 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Reset
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}
            </>
          )}

        </motion.div>
      )}
    </AnimatePresence>

    {/* Portal: context menu, rename error, duplicate dialog — outside motion.div to avoid transform offset */}
    <ContextMenuPortal
      contextMenu={contextMenu}
      contextMenuRef={contextMenuRef}
      isAirflow={isAirflow}
      onExportFile={onExportFile}
      onViewDiff={onViewDiff}
      onCtxRename={handleCtxRename}
      onCtxExport={handleCtxExport}
      onCtxViewDiff={handleCtxViewDiff}
      onCtxDelete={handleCtxDelete}
    />

    <RenameErrorPortal renameError={renameError} renamingPath={renamingPath} />

    <DuplicateMoveDialog
      duplicateMove={duplicateMove}
      onReplace={handleDuplicateReplace}
      onCancel={handleDuplicateCancel}
    />
  </>
  )
}
