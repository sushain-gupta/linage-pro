import { useState, useCallback, useEffect, useRef } from 'react'
import { useReactFlow } from 'reactflow'
import { AnimatePresence } from 'framer-motion'
import {
  Plus,
  Copy,
  Trash2,
  Palette,
  Undo2,
  Redo2,
  BoxSelect,
  Cable,
  Search,
  Code2,
} from 'lucide-react'
import { useSelector, useDispatch } from 'react-redux'
import {
  addNode,
  duplicateNode,
  deleteSelected,
  updateSelectedNodesColor,
  undo,
  redo,
  selectAllNodes,
  selectAllEdges,
  selectNodes,
  selectSelectedNodeIds,
  selectSelectedEdgeIds,
  selectUndoStack,
  selectRedoStack,
  selectPreviewMode,
  selectPreviewDirection,
  selectPreviewAnimate,
  selectPreviewNodeId,
  selectPreviewEdgeId,
} from '../../store/playgroundSlice'
import { selectFile } from '../../store/workspaceSlice'
import NodeColorPicker from './components/NodeColorPicker'
import { isSqlDialect } from '../../config/sqlDialects'
import { getCursorPosition } from './utils/cursorPosition'
import { isMac as isMacPlatform } from '../../utils/platform'
import useToolbarKeyboardShortcuts from './hooks/useToolbarKeyboardShortcuts'
import TemplatesDropdown from './components/toolbar/TemplatesDropdown'
import LayoutDropdown from './components/toolbar/LayoutDropdown'
import PreviewModeControls from './components/toolbar/PreviewModeControls'
import EdgeStyleButtons from './components/toolbar/EdgeStyleButtons'
import { ImportDropdown, ExportDropdown } from './components/toolbar/ImportExportDropdowns'

function ToolbarButton({ icon: Icon, label, onClick, active, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`p-2 rounded-lg transition-all duration-150 relative group
        ${active
          ? 'dark:bg-brand-500/20 bg-brand-500/10 dark:text-brand-400 text-brand-600'
          : 'dark:text-slate-400 text-slate-500 hover:dark:text-slate-200 hover:text-slate-800 hover:dark:bg-slate-700/50 hover:bg-slate-200/50'
        }
        ${disabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <Icon size={16} />
      <span className="absolute top-full mt-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px]
        dark:bg-slate-700 bg-slate-800 text-white whitespace-nowrap
        opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
        {label}
      </span>
    </button>
  )
}

function Divider() {
  return <div className="w-px h-6 dark:bg-slate-700 bg-slate-300 mx-1" />
}

export default function Toolbar({ onImport, onExportJson, onExportCsv, onExportImage, onExportAirflow, onExportSql, onExportWorkspaceZip, onSearch, boardType = 'task', sqlPreviewOpen, onToggleSqlPreview }) {
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showImportMenu, setShowImportMenu] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [showLayoutMenu, setShowLayoutMenu] = useState(false)
  const [showTemplatesMenu, setShowTemplatesMenu] = useState(false)
  const toolbarRef = useRef(null)
  const colorBtnRef = useRef(null)
  const reactFlowInstance = useReactFlow()
  const dispatch = useDispatch()
  const isTaskBoard = boardType === 'task'

  // Close all popovers when clicking outside the toolbar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target)) {
        const inColorPicker = e.target.closest?.('[data-color-picker]')
        if (!inColorPicker) setShowColorPicker(false)
        setShowImportMenu(false)
        setShowExportMenu(false)
        setShowLayoutMenu(false)
        setShowTemplatesMenu(false)
      }
    }
    document.addEventListener('pointerdown', handleClickOutside, true)
    return () => document.removeEventListener('pointerdown', handleClickOutside, true)
  }, [])

  const selectedNodeIds = useSelector(selectSelectedNodeIds)
  const selectedEdgeIds = useSelector(selectSelectedEdgeIds)
  const undoStackVal = useSelector(selectUndoStack)
  const redoStackVal = useSelector(selectRedoStack)
  const previewMode = useSelector(selectPreviewMode)
  const nodes = useSelector(selectNodes)
  const previewDirectionVal = useSelector(selectPreviewDirection)
  const previewAnimateVal = useSelector(selectPreviewAnimate)
  const previewNodeId = useSelector(selectPreviewNodeId)
  const previewEdgeId = useSelector(selectPreviewEdgeId)
  const hasNodeSelection = selectedNodeIds.length > 0
  const hasEdgeSelection = selectedEdgeIds.length > 0
  const hasSelection = hasNodeSelection || hasEdgeSelection

  const getPlacementPosition = useCallback(() => {
    return getCursorPosition() || reactFlowInstance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    })
  }, [reactFlowInstance])

  const handleAddNode = useCallback(() => {
    const pos = getPlacementPosition()
    dispatch(selectFile(null))
    dispatch(addNode(pos, boardType))
  }, [dispatch, boardType, getPlacementPosition])

  const handleColorSelect = useCallback(
    (color) => {
      if (hasNodeSelection) dispatch(updateSelectedNodesColor(color))
    },
    [hasNodeSelection, dispatch]
  )

  const closeAllMenus = useCallback(() => {
    setShowImportMenu(false)
    setShowExportMenu(false)
    setShowLayoutMenu(false)
    setShowTemplatesMenu(false)
  }, [])

  // Keyboard shortcuts
  useToolbarKeyboardShortcuts({
    handleAddNode,
    previewMode,
    previewNodeId,
    previewEdgeId,
  })

  return (
    <div
      ref={toolbarRef}
      data-tour="toolbar"
      className="flex items-center gap-0.5 px-2 py-1"
    >
      <div data-tour="add-node" className="flex">
        <ToolbarButton icon={Plus} label="Add Node (A)" onClick={handleAddNode} disabled={previewMode} />
      </div>

      {/* SQL Templates dropdown */}
      {isSqlDialect(boardType) && (
        <TemplatesDropdown
          open={showTemplatesMenu}
          onToggle={() => { setShowTemplatesMenu(!showTemplatesMenu); setShowImportMenu(false); setShowExportMenu(false); setShowLayoutMenu(false) }}
          onClose={() => setShowTemplatesMenu(false)}
          getPlacementPosition={getPlacementPosition}
          previewMode={previewMode}
          ToolbarButton={ToolbarButton}
        />
      )}

      <ToolbarButton icon={Copy} label="Duplicate (Cmd+D)" onClick={() => dispatch(duplicateNode(getCursorPosition()))} disabled={!hasNodeSelection || previewMode} />
      <ToolbarButton icon={Trash2} label="Delete (Del)" onClick={() => dispatch(deleteSelected())} disabled={!hasSelection || previewMode} />

      <div className="relative" ref={colorBtnRef}>
        <ToolbarButton
          icon={Palette}
          label="Color"
          onClick={() => setShowColorPicker(!showColorPicker)}
          disabled={!hasNodeSelection || previewMode}
        />
        <AnimatePresence>
          {showColorPicker && hasNodeSelection && (
            <NodeColorPicker
              onSelect={handleColorSelect}
              onClose={() => setShowColorPicker(false)}
              anchorRef={colorBtnRef}
            />
          )}
        </AnimatePresence>
      </div>

      <Divider />

      <ToolbarButton icon={Undo2} label="Undo (Cmd+Z)" onClick={() => dispatch(undo())} disabled={undoStackVal.length === 0} />
      <ToolbarButton icon={Redo2} label={isMacPlatform ? 'Redo (Cmd+Shift+Z)' : 'Redo (Ctrl+Shift+R)'} onClick={() => dispatch(redo())} disabled={redoStackVal.length === 0} />

      <Divider />

      <LayoutDropdown
        open={showLayoutMenu}
        onToggle={() => { setShowLayoutMenu(!showLayoutMenu); setShowImportMenu(false); setShowExportMenu(false) }}
        onClose={() => setShowLayoutMenu(false)}
        nodeCount={nodes.length}
        ToolbarButton={ToolbarButton}
      />

      <Divider />

      <div data-tour="search-btn" className="flex">
        <ToolbarButton icon={Search} label="Search Nodes (Cmd+K)" onClick={onSearch} disabled={nodes.length === 0} />
      </div>

      <Divider />

      {/* Select all nodes / edges */}
      <ToolbarButton
        icon={BoxSelect}
        label="Select All Nodes"
        onClick={() => dispatch(selectAllNodes())}
        disabled={previewMode}
      />
      <ToolbarButton
        icon={Cable}
        label="Select All Edges"
        onClick={() => dispatch(selectAllEdges())}
        disabled={previewMode}
      />

      <Divider />

      <EdgeStyleButtons previewMode={previewMode} ToolbarButton={ToolbarButton} />

      <Divider />

      {/* SQL Preview toggle (SQL boards only) */}
      {isSqlDialect(boardType) && (
        <div data-tour="sql-preview">
          <ToolbarButton
            icon={Code2}
            label="SQL Preview"
            onClick={onToggleSqlPreview}
            active={sqlPreviewOpen}
          />
        </div>
      )}
      {isSqlDialect(boardType) && <Divider />}

      <Divider />
      <PreviewModeControls
        previewMode={previewMode}
        previewDirectionVal={previewDirectionVal}
        previewAnimateVal={previewAnimateVal}
        ToolbarButton={ToolbarButton}
      />

      <Divider />

      {/* Workspace / Import */}
      <div data-tour="import-export" className="flex items-center gap-0.5">
        {/* Import dropdown for task boards */}
        {isTaskBoard && (
          <ImportDropdown
            open={showImportMenu}
            onToggle={() => { setShowImportMenu(!showImportMenu); setShowExportMenu(false); setShowLayoutMenu(false) }}
            onImport={onImport}
            onClose={() => setShowImportMenu(false)}
            ToolbarButton={ToolbarButton}
          />
        )}

        {/* Export dropdown */}
        <ExportDropdown
          open={showExportMenu}
          onToggle={() => { setShowExportMenu(!showExportMenu); setShowImportMenu(false); setShowLayoutMenu(false) }}
          onClose={() => setShowExportMenu(false)}
          onExportJson={onExportJson}
          onExportCsv={onExportCsv}
          onExportImage={onExportImage}
          onExportAirflow={onExportAirflow}
          onExportSql={onExportSql}
          onExportWorkspaceZip={onExportWorkspaceZip}
          boardType={boardType}
          ToolbarButton={ToolbarButton}
        />
      </div>
    </div>
  )
}
