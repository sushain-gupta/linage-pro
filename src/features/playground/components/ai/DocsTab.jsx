import { useSelector } from 'react-redux'
import { BookOpen, Download } from 'lucide-react'
import { selectNodes, selectEdges } from '../../../../store/playgroundSlice'
import { getModel } from '../../../../utils/aiConstants'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { CopyButton, ResponseArea, ActionButton } from './SharedAiComponents'

export default function DocsTab({ sql, lineage, boardType }) {
  const { text, loading, stream, cancel } = useStreamingResponse()
  const nodes = useSelector(selectNodes)
  const edges = useSelector(selectEdges)
  const hasData = !!sql || nodes.length > 0

  const handleGenerate = () => {
    const boardLineage = lineage && Object.keys(lineage).length > 0
      ? lineage
      : {
          nodes: nodes.map((n) => ({ id: n.id, label: n.data?.label || n.id, type: n.data?.type || 'table', columns: n.data?.columns })),
          edges: edges.map((e) => ({ source: e.source, target: e.target })),
        }
    stream('/ai/document', { sql: sql || '', lineage: boardLineage, model: getModel(boardType), boardType: boardType || '' })
  }

  const handleDownload = () => {
    const blob = new Blob([text], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'pipeline-docs.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2.5 border-b dark:border-slate-700/40 border-slate-200/80
        flex items-center justify-between">
        <span className="text-[11px] dark:text-slate-500 text-slate-500">Auto-generated pipeline documentation</span>
        <ActionButton
          onClick={handleGenerate}
          loading={loading}
          onCancel={cancel}
          disabled={!hasData}
          icon={BookOpen}
          label="Generate"
          color="emerald"
        />
      </div>
      <ResponseArea text={text} loading={loading} placeholder="Click Generate to create pipeline documentation" icon={BookOpen} />
      {text && !loading && (
        <div className="px-4 py-2 border-t dark:border-slate-700/40 border-slate-200/80 flex justify-end gap-1.5">
          <button
            onClick={handleDownload}
            title="Download .md"
            className="p-1 rounded-md dark:text-slate-400 text-slate-500
              hover:dark:bg-slate-600 hover:bg-slate-200 transition-colors"
          >
            <Download size={13} />
          </button>
          <CopyButton text={text} />
        </div>
      )}
    </div>
  )
}
