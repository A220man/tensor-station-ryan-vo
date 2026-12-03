import { useState, useCallback, useRef } from 'react'
import { workflowApi } from './api/client'
import { Node, Edge, addEdge, Connection, ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState, MarkerType } from 'reactflow'
import 'reactflow/dist/style.css'
import './App.css'
import { clampViewport, MIN_ZOOM, MAX_ZOOM, Viewport } from './canvas/viewport'
import { createNodeFromDrop } from './canvas/nodes'

const initialNodes: Node[] = [
  { id: '1', type: 'input', position: { x: 250, y: 50 }, data: { label: 'Checkpoint Loader' } },
  { id: '2', position: { x: 250, y: 200 }, data: { label: 'CLIP Text Encode (Positive)' } },
  { id: '3', position: { x: 250, y: 350 }, data: { label: 'CLIP Text Encode (Negative)' } },
  { id: '4', position: { x: 500, y: 200 }, data: { label: 'KSampler' } },
  { id: '5', type: 'output', position: { x: 750, y: 200 }, data: { label: 'VAE Decode' } },
  { id: '6', position: { x: 1000, y: 200 }, data: { label: 'Save Image' } },
]

const initialEdges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e1-3', source: '1', target: '3', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e2-4', source: '2', target: '4', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e3-4', source: '3', target: '4', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e1-4', source: '1', target: '4', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e4-5', source: '4', target: '5', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
  { id: 'e5-6', source: '5', target: '6', type: 'smoothstep', markerEnd: { type: MarkerType.ArrowClosed } },
]

export default function App() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)
  const [selectedNode, setSelectedNode] = useState<Node | null>(null)

  const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges])

  const onNodeClick = useCallback((_evt: unknown, node: Node) => {
    setSelectedNode(node)
  }, [])

  const onMove = useCallback((_evt: unknown, viewport: Viewport) => {
    viewportRef.current = viewport
    // Clamp pan/zoom to keep the canvas within usable bounds.
    const clamped = clampViewport(viewport, { width: 4000, height: 3000 })
    if (clamped.zoom !== viewport.zoom || clamped.x !== viewport.x || clamped.y !== viewport.y) {
      // ReactFlow applies the returned viewport; returning undefined keeps its own state.
      return clamped
    }
    return undefined
  }, [])

  // Track the latest viewport so drop coordinates can be converted to flow space.
  const viewportRef = useRef<Viewport>({ x: 0, y: 0, zoom: 1 })
  const wrapperRef = useRef<HTMLDivElement>(null)

  const onDragOver = useCallback((evt: React.DragEvent) => {
    evt.preventDefault()
    evt.dataTransfer.dropEffect = 'move'
  }, [])

  const onDrop = useCallback((evt: React.DragEvent) => {
    evt.preventDefault()
    const type = evt.dataTransfer.getData('application/tensorstation-node') || evt.dataTransfer.getData('text/plain')
    const rect = wrapperRef.current?.getBoundingClientRect()
    if (!rect) return
    const vp = viewportRef.current
    const position = {
      x: (evt.clientX - rect.left - vp.x) / vp.zoom,
      y: (evt.clientY - rect.top - vp.y) / vp.zoom,
    }
    const node = createNodeFromDrop(type, position, Date.now())
    if (node) setNodes((nds) => nds.concat(node))
  }, [setNodes])

    const saveWorkflow = useCallback(async () => {
    const workflow = {
      name: 'My Workflow',
      nodes,
      edges,
      timestamp: Date.now(),
    }
    // Save to localStorage for instant availability
    localStorage.setItem('tensor-station-workflow', JSON.stringify(workflow))
    // Also persist to backend
    try {
      await workflowApi.create(workflow)
    } catch (error) {
      console.error('Failed to save workflow to backend:', error)
    }
  }, [nodes, edges])

    const loadWorkflow = useCallback(async () => {
    // Try backend first
    try {
      const workflows = (await workflowApi.list({ limit: 1 })).data
      if (workflows && workflows.length > 0) {
        const workflow = workflows[0]
        setNodes(workflow.nodes)
        setEdges(workflow.edges)
        localStorage.setItem('tensor-station-workflow', JSON.stringify(workflow))
        return
      }
    } catch (error) {
      console.error('Failed to fetch workflow from backend:', error)
    }
    // Fall back to localStorage
    const saved = localStorage.getItem('tensor-station-workflow')
    if (saved) {
      const workflow = JSON.parse(saved)
      setNodes(workflow.nodes)
      setEdges(workflow.edges)
    } else {
      alert('No saved workflow found')
    }
  }, [setNodes, setEdges])

  return (
    <div className="app">
      <header className="header">
        <h1>Tensor Station</h1>
        <div className="header-actions">
          <button className="btn btn-primary" onClick={() => alert('Execute workflow (backend integration pending)')}>
            Execute
          </button>
          <button className="btn btn-secondary" onClick={saveWorkflow}>
            Save
          </button>
          <button className="btn btn-secondary" onClick={loadWorkflow}>
            Load
          </button>
          <button className="btn btn-secondary" onClick={() => {
            setNodes(initialNodes)
            setEdges(initialEdges)
            setSelectedNode(null)
          }}>
            Reset
          </button>
        </div>
      </header>
      <div className="main-content">
        <aside className="sidebar">
          <h2>Nodes</h2>
          <div className="node-palette">
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "checkpoint_loader")} data-node-type="checkpoint_loader">
              Checkpoint Loader
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "clip_encode")} data-node-type="clip_encode">
              CLIP Text Encode
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "ksampler")} data-node-type="ksampler">
              KSampler
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "vae_decode")} data-node-type="vae_decode">
              VAE Decode
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "save_image")} data-node-type="save_image">
              Save Image
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "lora_loader")} data-node-type="lora_loader">
              LoRA Loader
            </div>
            <div className="palette-item" draggable={true} onDragStart={(e) => e.dataTransfer.setData("application/tensorstation-node", "controlnet")} data-node-type="controlnet">
              ControlNet
            </div>
          </div>
        </aside>
        <main className="canvas-wrapper" ref={wrapperRef} onDrop={onDrop} onDragOver={onDragOver}>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onMove={onMove}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </main>
        {selectedNode && (
          <aside className="properties-panel">
            <h3>Node Properties</h3>
            <p>ID: {selectedNode.id}</p>
            <p>Type: {selectedNode.type || 'default'}</p>
            <pre>{JSON.stringify(selectedNode.data, null, 2)}</pre>
            <button
              className="btn btn-primary"
              onClick={() => {
                setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id))
                setSelectedNode(null)
              }}
            >
              Remove Node
            </button>
          </aside>
        )}
      </div>
    </div>
  )
}
