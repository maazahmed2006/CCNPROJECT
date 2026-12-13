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
import { useCallback, useEffect, type DragEvent } from 'react'
import type { DeviceNode as DeviceNodeType, LinkEdge as LinkEdgeType } from '../../lib/flow'
import { useEditorStore } from '../../stores/editorStore'
import { useSimulationStore } from '../../stores/simulationStore'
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
  const { screenToFlowPosition, fitView } = useReactFlow()

  // The trace panel takes space below the canvas; refit so the whole network stays visible.
  const traceId = useSimulationStore((s) => s.result?.simulation_id ?? null)
  useEffect(() => {
    const t = setTimeout(() => void fitView({ padding: 0.12, maxZoom: 1.2, duration: 250 }), 120)
    return () => clearTimeout(t)
  }, [traceId, fitView])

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
    <div className="flex h-full w-full flex-col">
    <div className="relative min-h-0 flex-1" onDragOver={onDragOver} onDrop={onDrop}>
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
        connectionLineStyle={{ stroke: '#171717', strokeWidth: 2, strokeDasharray: '5 4' }}
        deleteKeyCode={['Backspace', 'Delete']}
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        snapToGrid
        snapGrid={[10, 10]}
        minZoom={0.2}
        maxZoom={2.5}
        fitView
        fitViewOptions={{ padding: 80, maxZoom: 1.2 }}
        proOptions={{ hideAttribution: true }}
        forceColorMode="light"
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#d4d4d4" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          className="!bg-white"
          maskColor="rgba(250,250,250,0.75)"
          nodeColor={(node) => {
            const device = devices.find((d) => d.id === node.id)
            return device ? DEVICE_META[device.type].accent : '#a3a3a3'
          }}
          nodeBorderRadius={6}
        />
      </ReactFlow>

      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-sm rounded-2xl border border-dashed border-neutral-300 bg-white/70 p-6 text-center">
            <p className="text-sm font-semibold text-neutral-800">
              {hasProject ? 'This topology is empty' : 'No project open'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              {hasProject
                ? 'Drag a router, switch, PC or server from the left panel onto the canvas, then drag from one device’s green dot to another to link them.'
                : 'Create or open a project from the top bar. You can start building now; a project is needed to save.'}
            </p>
          </div>
        </div>
      )}
    </div>
    <PacketPanel />
    </div>
  )
}
