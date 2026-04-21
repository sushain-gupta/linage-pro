import { useSelector } from 'react-redux'
import { Sparkles } from 'lucide-react'
import { selectNodes, selectEdges } from '../../../../store/playgroundSlice'
import { getModel } from '../../../../utils/aiConstants'
import useStreamingResponse from '../../hooks/useStreamingResponse'
import { CopyButton, ResponseArea, ActionButton } from './SharedAiComponents'

export default function SummaryTab({ sql, lineage, boardType }) {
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
    stream('/ai/summarize', { sql: sql || '', lineage: boardLineage, model: getModel(boardType), boardType: boardType || '' })
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2.5 border-b dark:border-slate-700/40 border-slate-200/80
        flex items-center justify-between">
        <span className="text-[11px] dark:text-slate-500 text-slate-500">Pipeline overview in plain English</span>
        <ActionButton
          onClick={handleGenerate}
          loading={loading}
          onCancel={cancel}
          disabled={!hasData}
          icon={Sparkles}
          label="Generate"
          color="brand"
        />
      </div>
      <ResponseArea text={text} loading={loading} placeholder="Click Generate to summarize your pipeline" icon={Sparkles} />
      {text && !loading && (
        <div className="px-4 py-2 border-t dark:border-slate-700/40 border-slate-200/80 flex justify-end">
          <CopyButton text={text} />
        </div>
      )}
    </div>
  )
}
