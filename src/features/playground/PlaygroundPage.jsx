import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { ReactFlowProvider, useReactFlow } from 'reactflow'
import { useSelector, useDispatch } from 'react-redux'
import { selectBoardById, createBoard, updateBoardData, renameBoard } from '../../store/boardSlice'
import {
  loadFromBoard,
  replaceGraph,
  setLastSql,
  setLastLineage,
  selectNodes,
  selectEdges,
  selectLastSql,
  selectLastLineage,
  selectSelectedNodeIds,
  selectActiveColumnTrace,
  setActiveColumnTrace,
  selectActiveTagTrace,
  setActiveTagTrace,
  selectPreviewMode,
} from '../../store/playgroundSlice'
import Navbar from '../../components/Navbar'
import PlaygroundCanvas from './PlaygroundCanvas'
import Toolbar from './Toolbar'
import ImportModal from './components/modals/CsvUploadModal'

import WorkspaceFileTree from './WorkspaceFileTree'
import AiPanel from './AiPanel'
import AiPill from './AiPill'
import NodeSearchBar from './components/NodeSearchBar'
import WelcomeIntro from './components/modals/WelcomeIntro'
import { AnimatePresence } from 'framer-motion'
import GuidedTour from './components/modals/GuidedTour'
import ShortcutsModal from './components/modals/ShortcutsModal'
import NodeInspectorPanel from './NodeInspectorPanel'
import SqlPreviewPanel from './components/SqlPreviewPanel'

import DiffViewerModal from './components/modals/DiffViewerModal'
import DataPreviewGrid from './components/DataPreviewGrid'
import { autoLayout, layoutEdgeHandles } from '../../utils/autoLayout'
import { exportAsJson, exportAsCsv, exportAsImage, exportAsAirflow, exportAsSql, exportWorkspaceAsZip, exportWorkspaceFile } from '../../utils/exportUtils'
import { isSqlDialect } from '../../config/sqlDialects'
import { selectWorkspaceActive, selectWorkspaceFiles, selectWorkspaceBoardId, selectSelectedFile, closeWorkspace, restoreWorkspace, selectFile } from '../../store/workspaceSlice'
import { Database, SlidersHorizontal, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { simulateNodeData } from '../../utils/dataSimulator'
import { previewData } from '../../store/thunks/sqlThunks'

const TOUR_SEEN_KEY = 'lineage-pro-tour-seen'

function PlaygroundInner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const reactFlowWrapper = useRef(null)
  const reactFlowInstance = useReactFlow()
  const [importFormat, setImportFormat] = useState(null)
  const [aiOpen, setAiOpen] = useState(false)
  const [panelWidth, setPanelWidth] = useState(400)
  const [fixRequest, setFixRequest] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [showIntro, setShowIntro] = useState(false)
  const [tourActive, setTourActive] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [sqlPreviewOpen, setSqlPreviewOpen] = useState(false)
  const [leftPanelTab, setLeftPanelTab] = useState(null) // null | 'workspace' | 'history'
  const [dataPreview, setDataPreview] = useState(null)  // { tableName, columns, columnTypes, rows } | null
  const [dataPreviewVisible, setDataPreviewVisible] = useState(true) // toggle for data preview tab
  const [dataSource, setDataSource] = useState('simulated') // 'simulated' | 'live'
  const [liveLoading, setLiveLoading] = useState(false)
  const [inspectorVisible, setInspectorVisible] = useState(true) // toggle for properties panel
  const [diffFilePath, setDiffFilePath] = useState(null) // file path for diff viewer modal
  const [previewPanelHeight, setPreviewPanelHeight] = useState(280)
  const dispatch = useDispatch()

  const board = useSelector(selectBoardById(id))
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const lastSql = useSelector(selectLastSql)
  const lastLineage = useSelector(selectLastLineage)
  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const workspaceActive = useSelector(selectWorkspaceActive)
  const workspaceBoardId = useSelector(selectWorkspaceBoardId)
  const workspaceFiles = useSelector(selectWorkspaceFiles)
  const wsSelectedFile = useSelector(selectSelectedFile)
  const activeColumnTrace = useSelector(selectActiveColumnTrace)
  const activeTagTrace = useSelector(selectActiveTagTrace)
  const previewMode = useSelector(selectPreviewMode)
  const workspaceState = useSelector((state) => state.workspace)
  const workspaceModifiedCount = useMemo(
    () => Object.values(workspaceFiles).filter((f) => f.modified).length,
    [workspaceFiles]
  )

  const boardType = board?.type || 'task'

  // A node is actively selected (inspector would be relevant)
  const selectedNodeId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : null
  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : null
  const isSelectedTask = !!selectedNode && !selectedNode.data?.nodeType
  const nodeSelected = !!selectedNode && (!!dataPreview || isSelectedTask)

  // Auto-simulate data preview when selected node changes
  useEffect(() => {
    if (!selectedNodeId) {
      setDataPreview(null)
      setDataPreviewVisible(true)
      setInspectorVisible(true)
      setDataSource('simulated')
      return
    }
    const result = simulateNodeData(selectedNodeId, nodes, edges)
    const node = nodes.find((n) => n.id === selectedNodeId)
    if (!result.columns || result.columns.length === 0) {
      setDataPreview(null)
      return
    }
    setDataPreview({
      tableName: node?.data?.sourceTable || node?.data?.label || 'table',
      columns: result.columns,
      columnTypes: result.columnTypes,
      rows: result.rows,
    })
    setDataSource('simulated')
  }, [selectedNodeId, nodes, edges])

  // Fetch live data from backend when dataSource switches to 'live'
  const fetchLivePreview = useCallback(async () => {
    if (!selectedNode) return
    const tableRef = selectedNode.data?.sourceTable
    if (!tableRef) return
    setLiveLoading(true)
    try {
      const data = await dispatch(previewData({ dialect: boardType, table_ref: tableRef, limit: 100 })).unwrap()
      if (!data.ok) throw new Error(data.error || 'Preview failed')
      // Backend returns { ok, columns: string[], rows: any[][] }
      setDataPreview({
        tableName: tableRef,
        columns: data.columns,
        columnTypes: data.columns.reduce((acc, c) => ({ ...acc, [c]: 'unknown' }), {}),
        rows: data.rows,
      })
    } catch (err) {
      console.error('Live preview fetch failed:', err)
      // Fall back to simulated
      setDataSource('simulated')
    } finally {
      setLiveLoading(false)
    }
  }, [selectedNode, boardType, dispatch])

  const isTaskBoard = boardType === 'task'
  const railWidth = !isTaskBoard ? 32 : 0

  // Compute panel offsets for DataPreviewGrid
  const leftPanelOpen = leftPanelTab !== null
  const leftOffset = railWidth + (leftPanelOpen ? 280 : 0)
  const rightOffset = nodeSelected && inspectorVisible && !previewMode ? 320 : aiOpen ? panelWidth : 0

  const saveTimerRef = useRef(null)
  const loadedIdRef = useRef(null)

  // Load board data on mount (or create if navigated with a new id)
  useEffect(() => {
    if (loadedIdRef.current === id) return
    if (!board) {
      const type = searchParams.get('type') || 'task'
      dispatch(createBoard(null, id, type))
      dispatch(loadFromBoard({ nodes: [], edges: [] }))
      dispatch(closeWorkspace())
      loadedIdRef.current = id
      return
    }
    loadedIdRef.current = id
    dispatch(loadFromBoard({ nodes: board.nodes, edges: board.edges }))
    if (board.lastSql) dispatch(setLastSql(board.lastSql))
    if (board.lastLineage && Object.keys(board.lastLineage).length > 0) dispatch(setLastLineage(board.lastLineage))
    // Restore workspace saved with this board, or close if none
    if (board.workspace) {
      dispatch(restoreWorkspace(board.workspace))
    } else {
      dispatch(closeWorkspace())
    }
  }, [id, board, dispatch])

  // Save viewport when user pans/zooms (debounced via the auto-save timer)
  const viewportRef = useRef(null)
  const handleViewportChange = useCallback((_event, viewport) => {
    viewportRef.current = viewport
    // Trigger a save — clear existing timer and save with current viewport
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      dispatch(updateBoardData({ id, nodes, edges, lastSql, lastLineage, viewport: viewportRef.current, workspace: workspaceState }))
    }, 800)
  }, [id, nodes, edges, lastSql, lastLineage, workspaceState, dispatch])

  // Debounced auto-save (also captures latest viewport)
  useEffect(() => {
    if (!board) return
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      const viewport = viewportRef.current || reactFlowInstance.getViewport()
      dispatch(updateBoardData({ id, nodes, edges, lastSql, lastLineage, viewport, workspace: workspaceState }))
    }, 800)
    return () => clearTimeout(saveTimerRef.current)
  }, [nodes, edges, lastSql, lastLineage, workspaceState, id, board, dispatch, reactFlowInstance])

  // Show welcome intro on first board creation (no nodes, tour not seen)
  const tourCheckedRef = useRef(false)
  useEffect(() => {
    if (tourCheckedRef.current) return
    if (!board || !loadedIdRef.current) return
    if (nodes.length === 0 && !localStorage.getItem(TOUR_SEEN_KEY)) {
      tourCheckedRef.current = true
      setShowIntro(true)
    }
  }, [board, nodes])

  const handleRename = useCallback((name) => {
    dispatch(renameBoard({ id, name }))
  }, [id, dispatch])

  const handleExportJson = useCallback(() => {
    exportAsJson(nodes, edges, board?.name || 'lineage')
  }, [nodes, edges, board])

  const handleExportCsv = useCallback(() => {
    exportAsCsv(nodes, edges, board?.name || 'lineage')
  }, [nodes, edges, board])

  const handleExportImage = useCallback(() => {
    if (reactFlowWrapper.current) {
      exportAsImage(reactFlowWrapper.current)
    }
  }, [])

  const handleExportAirflow = useCallback(() => {
    exportAsAirflow(nodes, edges, board?.name || 'dag')
  }, [nodes, edges, board])

  const handleExportSql = useCallback((mode = 'create') => {
    exportAsSql(nodes, edges, board?.name || 'query', mode, boardType)
  }, [nodes, edges, board, boardType])

  const handleExportWorkspaceZip = useCallback(() => {
    exportWorkspaceAsZip(workspaceFiles, nodes, edges, boardType, board?.name || 'workspace')
  }, [workspaceFiles, nodes, edges, boardType, board])

  const handleExportWorkspaceFile = useCallback((filePath) => {
    exportWorkspaceFile(filePath, workspaceFiles, nodes, edges, boardType)
  }, [workspaceFiles, nodes, edges, boardType])

  const handleViewDiff = useCallback((filePath) => {
    setDiffFilePath(filePath)
  }, [])

  const handleImportFromAi = useCallback((data) => {
    if (!data.nodes || !data.edges) return
    const rfNodes = data.nodes.map((n) => ({
      id: n.id,
      type: 'custom',
      position: { x: 0, y: 0 },
      data: {
        label: n.label,
        color: n.color || '#64748b',
        nodeType: n.type || 'table',
        columns: n.data?.columns || [],
        groupBy: n.data?.groupBy || [],
        where: n.data?.where || null,
        joins: n.data?.joins || [],
        joinConditions: n.data?.joinConditions || [],
        expressions: n.data?.expressions || [],
        subtype: n.data?.subtype || null,
        cteName: n.data?.cteName || null,
        sourceTable: n.data?.sourceTable || null,
        alias: n.data?.alias || null,
        aiDescription: '',
      },
    }))
    const rfEdges = data.edges.map((e, i) => ({
      id: e.id || `e-${e.source}-${e.target}-${i}`,
      source: e.source,
      target: e.target,
      type: e.type || 'default',
      style: { strokeWidth: 2 },
      data: {
        dotted: e.data?.dotted || e.dotted || false,
        type: e.data?.type || e.type || 'default',
        joinType: e.data?.joinType || '',
        joinConditions: e.data?.joinConditions || [],
        showAnnotation: e.data?.showAnnotation || false,
        setOperation: e.data?.setOperation || '',
      },
    }))
    const laid = autoLayout(rfNodes, rfEdges, 'LR', isSqlDialect(boardType) ? {} : { align: 'UL' })
    const laidEdges = layoutEdgeHandles(rfEdges, 'LR')
    dispatch(replaceGraph({ nodes: laid, edges: laidEdges }))

    // Pan to start node (leftmost after layout since AI imports lack positionTag)
    if (laid.length > 0) {
      const start = laid.find((n) => n.data?.positionTag === 'start')
        || laid.reduce((left, n) => (n.position.x < left.position.x ? n : left), laid[0])
      setTimeout(() => {
        reactFlowInstance.setCenter(
          start.position.x + 144,
          start.position.y + 50,
          { zoom: 0.85, duration: 400 }
        )
      }, 60)
    }
  }, [dispatch, reactFlowInstance])

  // Cmd+K / Ctrl+K to open node search, ? to open shortcuts, Esc to close left panel / deselect file
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = e.target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return
        e.preventDefault()
        setShortcutsOpen((v) => !v)
      }
      if (e.key === 'Escape') {
        const tag = e.target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return
        if (activeTagTrace) {
          dispatch(setActiveTagTrace(null))
        } else if (activeColumnTrace) {
          dispatch(setActiveColumnTrace(null))
        } else if (leftPanelTab) {
          setLeftPanelTab(null)
        } else if (wsSelectedFile) {
          dispatch(selectFile(null))
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [leftPanelTab, wsSelectedFile, activeColumnTrace, activeTagTrace, dispatch])

  const handleStartTour = useCallback(() => {
    setShowIntro(false)
    setTourActive(true)
  }, [])

  const handleSkipIntro = useCallback(() => {
    setShowIntro(false)
    localStorage.setItem(TOUR_SEEN_KEY, 'true')
  }, [])

  const handleFinishTour = useCallback(() => {
    setTourActive(false)
    localStorage.setItem(TOUR_SEEN_KEY, 'true')
    // Strip tourDemo flag so the node behaves normally
    const updated = nodes.map((n) =>
      n.data?.tourDemo ? { ...n, data: { ...n.data, tourDemo: undefined } } : n
    )
    if (updated.some((n, i) => n !== nodes[i])) {
      dispatch(replaceGraph({ nodes: updated, edges }))
    }
  }, [nodes, edges, dispatch])

  const handleSpawnDemoNode = useCallback((type) => {
    const bt = type || boardType
    let data
    switch (bt) {
      case 'airflow':
        data = {
          label: 'extract_users',
          color: '#3b82f6',
          nodeType: 'airflow',
          subtype: 'task',
          operatorType: 'PythonOperator',
          triggerRule: '',
          retries: null,
          executionTimeout: null,
          visibleFields: [],
          aiDescription: '',
          tourDemo: true,
        }
        break
      case 'sql':
        data = {
          label: 'users_table',
          color: '#10b981',
          nodeType: 'table',
          columns: ['user_id', 'email', 'created_at'],
          columnTypes: { user_id: 'INT', email: 'VARCHAR', created_at: 'TIMESTAMP' },
          columnConstraints: { user_id: ['PK'] },
          aiDescription: '',
          tourDemo: true,
        }
        break
      default:
        data = {
          label: 'Q3 Revenue Report',
          color: '#6366f1',
          aiDescription: '',
          tourDemo: true,
        }
    }
    dispatch(replaceGraph({
      nodes: [{
        id: 'tour_demo_node',
        type: 'custom',
        position: { x: 400, y: 300 },
        data,
      }],
      edges: [],
    }))
  }, [dispatch, boardType])

  const handleClearCanvas = useCallback(() => {
    dispatch(replaceGraph({ nodes: [], edges: [] }))
  }, [dispatch])

  if (!board) return null

  return (
    <div className="h-screen flex flex-col">
      <Navbar
        boardName={board.name}
        onRename={handleRename}
        onShowShortcuts={() => setShortcutsOpen(true)}
        boardType={boardType}
        toolbarContent={
          <Toolbar
            onImport={(format) => setImportFormat(format)}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            onExportImage={handleExportImage}
            onExportAirflow={handleExportAirflow}
            onExportSql={handleExportSql}
            onExportWorkspaceZip={workspaceActive ? handleExportWorkspaceZip : undefined}
            onSearch={() => setSearchOpen(true)}
            boardType={boardType}
            sqlPreviewOpen={sqlPreviewOpen}
            onToggleSqlPreview={() => setSqlPreviewOpen((v) => !v)}
          />
        }
      />
      <div className="flex-1 pt-14 relative">
        <PlaygroundCanvas reactFlowWrapper={reactFlowWrapper} aiOpen={aiOpen} boardType={boardType} onViewportChange={handleViewportChange} />
        {/* ── Vertical navigation rail (non-task boards) ── */}
        {!isTaskBoard && (
          <div data-tour="workspace-rail" className="fixed top-14 left-0 bottom-0 w-8 z-40 flex flex-col items-center
            dark:bg-slate-900/95 bg-slate-100/95 backdrop-blur-sm
            border-r dark:border-slate-700/50 border-slate-300/70">
            <button
              onClick={() => {
                setLeftPanelTab((v) => v === 'workspace' ? null : 'workspace')
              }}
              className={`relative mt-4 cursor-pointer rounded-md px-1 py-2 transition-colors
                ${leftPanelTab === 'workspace'
                  ? 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                  : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600 hover:dark:bg-slate-800 hover:bg-slate-200'}`}
              title={workspaceActive ? 'Toggle workspace panel' : 'Open workspace'}
            >
              <span className="text-[9px] font-bold tracking-widest uppercase"
                style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                Workspace
              </span>
              {workspaceModifiedCount > 0 && (
                <span className="absolute top-2 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
              {wsSelectedFile && leftPanelTab !== 'workspace' && (
                <span className="absolute bottom-2 right-0.5 w-1.5 h-1.5 rounded-full bg-blue-400" />
              )}
            </button>
            <button
              onClick={() => setLeftPanelTab((v) => v === 'history' ? null : 'history')}
              className={`mt-2 cursor-pointer rounded-md px-1 py-2 transition-colors
                ${leftPanelTab === 'history'
                  ? 'bg-purple-500/20 text-purple-400 hover:bg-purple-500/30'
                  : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600 hover:dark:bg-slate-800 hover:bg-slate-200'}`}
              title="Version History"
            >
              <span className="text-[9px] font-bold tracking-widest uppercase"
                style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                History
              </span>
            </button>
            <button
              onClick={() => setLeftPanelTab((v) => v === 'tables' ? null : 'tables')}
              className={`mt-2 cursor-pointer rounded-md px-1 py-2 transition-colors
                ${leftPanelTab === 'tables'
                  ? (boardType === 'airflow' ? 'bg-orange-500/20 text-orange-400 hover:bg-orange-500/30' : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30')
                  : 'dark:text-slate-500 text-slate-400 hover:dark:text-slate-300 hover:text-slate-600 hover:dark:bg-slate-800 hover:bg-slate-200'}`}
              title={boardType === 'airflow' ? 'Tasks' : 'Tables & Objects'}
            >
              <span className="text-[9px] font-bold tracking-widest uppercase"
                style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}>
                {boardType === 'airflow' ? 'Tasks' : 'Tables'}
              </span>
            </button>
          </div>
        )}
        <AiPill
          aiOpen={aiOpen}
          panelWidth={panelWidth}
          onToggleAi={() => setAiOpen((v) => !v)}
          sql={lastSql}
          boardType={boardType}
          inspectorOffset={nodeSelected && inspectorVisible ? 320 : 0}
        />
        <AiPanel
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          sql={lastSql}
          lineage={lastLineage}
          onImportSql={handleImportFromAi}
          boardId={id}
          fixRequest={fixRequest}
          onFixRequestConsumed={() => setFixRequest(null)}
          panelWidth={panelWidth}
          setPanelWidth={setPanelWidth}
          boardType={boardType}
        />
        <NodeInspectorPanel visible={inspectorVisible} />
        <WorkspaceFileTree visible={leftPanelTab === 'workspace'} onExportFile={handleExportWorkspaceFile} onViewDiff={handleViewDiff} boardType={boardType} activeTab={leftPanelTab || 'workspace'} />
        {/* Left panel toggle handle — visible when workspace is active or history tab is open */}
        {!isTaskBoard && (workspaceActive || leftPanelTab) && (
          <button
            onClick={() => {
              if (leftPanelTab) setLeftPanelTab(null)
              else setLeftPanelTab('workspace')
            }}
            className="fixed top-1/2 -translate-y-1/2 z-50 flex items-center justify-center
              w-4 h-10 rounded-r-md cursor-pointer
              dark:bg-slate-800 bg-slate-200
              dark:border-slate-700 border-slate-300
              border border-l-0
              dark:hover:bg-slate-700 hover:bg-slate-300
              dark:text-slate-400 text-slate-500
              hover:dark:text-slate-200 hover:text-slate-700
              shadow-md transition-all duration-200"
            style={{ left: leftPanelOpen ? railWidth + 280 : railWidth }}
            title={leftPanelOpen ? 'Collapse panel (Esc)' : 'Expand explorer'}
          >
            {workspaceModifiedCount > 0 && leftPanelTab !== 'history' && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400" />
            )}
            {leftPanelOpen
              ? <ChevronLeft className="w-3 h-3" />
              : <ChevronRight className="w-3 h-3" />}
          </button>
        )}
        <AnimatePresence>
          {dataPreview && dataPreviewVisible && (
              <DataPreviewGrid
                key={dataPreview.tableName}
                tableName={dataPreview.tableName}
                columns={dataPreview.columns}
                columnTypes={dataPreview.columnTypes}
                rows={dataPreview.rows}
                onClose={() => setDataPreviewVisible(false)}
                panelHeight={previewPanelHeight}
                setPanelHeight={setPreviewPanelHeight}
                leftOffset={leftOffset}
                rightOffset={rightOffset}
                dataSource={dataSource}
                onDataSourceChange={(src) => {
                  setDataSource(src)
                  if (src === 'live') {
                    fetchLivePreview()
                  } else if (src === 'simulated' && selectedNodeId) {
                    // Re-run simulation to restore dummy data
                    const result = simulateNodeData(selectedNodeId, nodes, edges)
                    if (result.columns && result.columns.length > 0) {
                      const node = nodes.find((n) => n.id === selectedNodeId)
                      setDataPreview({
                        tableName: node?.data?.sourceTable || node?.data?.label || 'table',
                        columns: result.columns,
                        columnTypes: result.columnTypes,
                        rows: result.rows,
                      })
                    }
                  }
                }}
                liveLoading={liveLoading}
                hasSourceTable={!!selectedNode?.data?.sourceTable}
              />
          )}
        </AnimatePresence>
        {/* ── Bottom toggle bar (node selected only, not for task nodes) ── */}
        {nodeSelected && !isSelectedTask && (
          <div
            data-tour="data-preview-toggle"
            style={{ left: leftOffset, right: rightOffset, bottom: dataPreview && dataPreviewVisible ? previewPanelHeight : 0 }}
            className="fixed z-50 flex items-center gap-0.5 px-2 py-1
              bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur-sm
              border-t border-slate-200 dark:border-slate-700"
          >
            <button
              onClick={() => setDataPreviewVisible((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer
                ${dataPreviewVisible
                  ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-800/40'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
            >
              <Database className="w-3 h-3" />
              Data Preview
              {dataPreviewVisible
                ? <ChevronDown className="w-3 h-3" />
                : <ChevronUp className="w-3 h-3" />}
            </button>
          </div>
        )}
        <AnimatePresence>
          {sqlPreviewOpen && isSqlDialect(boardType) && (
            <SqlPreviewPanel onClose={() => setSqlPreviewOpen(false)} boardType={boardType} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {searchOpen && <NodeSearchBar onClose={() => setSearchOpen(false)} />}
        </AnimatePresence>
        <AnimatePresence>
          {importFormat && (
            <ImportModal format={importFormat} onClose={() => setImportFormat(null)} boardType={boardType} />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {showIntro && <WelcomeIntro onStartTour={handleStartTour} onSkip={handleSkipIntro} />}
        </AnimatePresence>
        {tourActive && <GuidedTour onFinish={handleFinishTour} onSpawnDemoNode={handleSpawnDemoNode} onClearCanvas={handleClearCanvas} boardType={boardType} />}
        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        <DiffViewerModal
          open={!!diffFilePath}
          onClose={() => setDiffFilePath(null)}
          filePath={diffFilePath}
          files={workspaceFiles}
          nodes={nodes}
          edges={edges}
          boardType={boardType}
        />
      </div>
    </div>
  )
}

export default function PlaygroundPage() {
  return (
    <ReactFlowProvider>
      <PlaygroundInner />
    </ReactFlowProvider>
  )
}
