import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type OnSelectionChangeParams,
} from '@xyflow/react'
import { useCallback, type DragEvent } from 'react'
import type { DeviceNode as DeviceNodeType, LinkEdge as LinkEdgeType } from '../../lib/flow'
import { useEditorStore } from '../../stores/editorStore'
import { toast } from '../../stores/toastStore'
import type { DeviceType } from '../../types/topology'
import { DeviceNode } from './DeviceNode'
import { DEVICE_META, DRAG_MIME } from './deviceMeta'
import { PacketPanel } from '../simulation/PacketPanel'
import { LinkEdge } from './LinkEdge'

const nodeTypes = { device: DeviceNode }
const edgeTypes = { link: LinkEdge }

const DEVICE_TYPES = new Set<string>(['router', 'switch', 'pc', 'server'])

export function TopologyCanvas() {
  const nodes = useEditorStore((s) => s.nodes)
  const edges = useEditorStore((s) => s.edges)
  const onNodesChange = useEditorStore((s) => s.onNodesChange)
  const onEdgesChange = useEditorStore((s) => s.onEdgesChange)
  const connect = useEditorStore((s) => s.connect)
  const addDevice = useEditorStore((s) => s.addDevice)
  const setSelection = useEditorStore((s) => s.setSelection)
  const hasProject = useEditorStore((s) => s.project !== null)
  const devices = useEditorStore((s) => s.topology.devices)
  const { screenToFlowPosition } = useReactFlow()

  const onConnect = useCallback(
    (connection: Connection) => {
      const result = connect(connection.source, connection.target)
      if (!result.ok) toast.error('Cannot create link', result.reason)
    },
    [connect],
  )

  const onSelectionChange = useCallback(
    ({ nodes: selectedNodes, edges: selectedEdges }: OnSelectionChangeParams<DeviceNodeType, LinkEdgeType>) => {
      if (selectedNodes.length === 1 && selectedEdges.length === 0) setSelection({ kind: 'device', id: selectedNodes[0].id })
      else if (selectedEdges.length === 1 && selectedNodes.length === 0)
        setSelection({ kind: 'link', id: selectedEdges[0].id })
      else setSelection(null)
    },
    [setSelection],
  )

  const onDragOver = useCallback((event: DragEvent) => {
    if (event.dataTransfer.types.includes(DRAG_MIME)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    }
  }, [])

  const onDrop = useCallback(
    (event: DragEvent) => {
      const type = event.dataTransfer.getData(DRAG_MIME)
      if (!DEVICE_TYPES.has(type)) return
      event.preventDefault()
      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY })
      // Centre the 168px-wide node under the cursor.
      addDevice(type as DeviceType, { x: position.x - 84, y: position.y - 30 })
    },
    [addDevice, screenToFlowPosition],
  )

  return (
    <div className="relative h-full w-full" onDragOver={onDragOver} onDrop={onDrop}>
      <ReactFlow<DeviceNodeType, LinkEdgeType>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onSelectionChange={onSelectionChange}
        isValidConnection={(c) => c.source !== c.target}
        connectionMode={ConnectionMode.Loose}
        connectionLineStyle={{ stroke: '#34d399', strokeWidth: 2, strokeDasharray: '5 4' }}
        deleteKeyCode={['Backspace', 'Delete']}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        snapToGrid
        snapGrid={[10, 10]}
        minZoom={0.2}
        maxZoom={2.5}
        fitView
        fitViewOptions={{ padding: 80, maxZoom: 1.2 }}
        proOptions={{ hideAttribution: true }}
        forceColorMode="dark"
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#334155" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          className="!bg-slate-900"
          maskColor="rgba(2,6,23,0.7)"
          nodeColor={(node) => {
            const device = devices.find((d) => d.id === node.id)
            return device ? DEVICE_META[device.type].accent : '#64748b'
          }}
          nodeBorderRadius={6}
        />
      </ReactFlow>

      <PacketPanel />

      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-sm rounded-2xl border border-dashed border-slate-700 bg-slate-900/70 p-6 text-center">
            <p className="text-sm font-semibold text-slate-200">
              {hasProject ? 'This topology is empty' : 'No project open'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {hasProject
                ? 'Drag a router, switch, PC or server from the left panel onto the canvas, then drag from one device’s green dot to another to link them.'
                : 'Create or open a project from the top bar. You can start building now; a project is needed to save.'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
