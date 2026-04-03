import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ReactFlowProvider, useReactFlow } from 'reactflow'
import useBoardStore from '../../store/useBoardStore'
import usePlaygroundStore from '../../store/usePlaygroundStore'
import Navbar from '../../components/Navbar'
import PlaygroundCanvas from './PlaygroundCanvas'
import Toolbar from './Toolbar'
import ImportModal from './CsvUploadModal'
import { exportAsJson, exportAsCsv, exportAsImage } from '../../utils/exportUtils'

function PlaygroundInner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const reactFlowWrapper = useRef(null)
  const reactFlowInstance = useReactFlow()
  const [importFormat, setImportFormat] = useState(null)

  const board = useBoardStore((s) => s.boards.find((b) => b.id === id))
  const updateBoardData = useBoardStore((s) => s.updateBoardData)
  const renameBoard = useBoardStore((s) => s.renameBoard)
  const loadFromBoard = usePlaygroundStore((s) => s.loadFromBoard)
  const nodes = usePlaygroundStore((s) => s.nodes)
  const edges = usePlaygroundStore((s) => s.edges)

  const saveTimerRef = useRef(null)

  // Load board data on mount
  useEffect(() => {
    if (!board) {
      navigate('/', { replace: true })
      return
    }
    loadFromBoard(board.nodes, board.edges)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Debounced auto-save
  useEffect(() => {
    if (!board) return
    clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      updateBoardData(id, nodes, edges)
    }, 800)
    return () => clearTimeout(saveTimerRef.current)
  }, [nodes, edges, id, board, updateBoardData])

  const handleRename = useCallback((name) => {
    renameBoard(id, name)
  }, [id, renameBoard])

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

  if (!board) return null

  return (
    <div className="h-screen flex flex-col">
      <Navbar boardName={board.name} onRename={handleRename} />
      <div className="flex-1 pt-14 relative">
        <PlaygroundCanvas reactFlowWrapper={reactFlowWrapper} />
        <Toolbar
          onImport={(format) => setImportFormat(format)}
          onExportJson={handleExportJson}
          onExportCsv={handleExportCsv}
          onExportImage={handleExportImage}
        />
        {importFormat && (
          <ImportModal format={importFormat} onClose={() => setImportFormat(null)} />
        )}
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
