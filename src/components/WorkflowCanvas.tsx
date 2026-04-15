import { useMemo, useCallback, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeMouseHandler,
  MarkerType,
  BackgroundVariant,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { useMachine } from "@xstate/react";
import { autosarWorkflowMachine, PHASE_SEQUENCE, PHASE_META } from "../machines/autosarWorkflow";

import { nodeTypes } from "./nodes";
import AnimatedEdge from "./edges/AnimatedEdge";
import ControlPanel from "./panels/ControlPanel";
import OutputPanel from "./panels/OutputPanel";

import type { AutosarPhase } from "../types/autosar";
import type { PhaseNodeData } from "./nodes/PhaseNode";

const edgeTypes = { animated: AnimatedEdge };

/** 根据阶段顺序构建边 */
function buildEdges(): Edge[] {
  const edges: Edge[] = [];
  // Row 1: 0→1→2→3
  for (let i = 0; i < 3; i++) {
    edges.push({
      id: `e-${PHASE_SEQUENCE[i]}-${PHASE_SEQUENCE[i + 1]}`,
      source: PHASE_SEQUENCE[i],
      target: PHASE_SEQUENCE[i + 1],
      type: "animated",
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      animated: true,
    });
  }
  // Row 1 → Row 2 bridge: 3→7 (right-bottom to right-top of row 2)
  // Actually: 3→4 by going down
  edges.push({
    id: `e-${PHASE_SEQUENCE[3]}-${PHASE_SEQUENCE[4]}`,
    source: PHASE_SEQUENCE[3],
    target: PHASE_SEQUENCE[4],
    type: "animated",
    markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
    animated: true,
  });
  // Row 2: 4→5→6→7
  for (let i = 4; i < 7; i++) {
    edges.push({
      id: `e-${PHASE_SEQUENCE[i]}-${PHASE_SEQUENCE[i + 1]}`,
      source: PHASE_SEQUENCE[i],
      target: PHASE_SEQUENCE[i + 1],
      type: "animated",
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      animated: true,
    });
  }
  return edges;
}

export default function WorkflowCanvas() {
  const [state, send] = useMachine(autosarWorkflowMachine);
  const ctx = state.context;

  const [selectedPhase, setSelectedPhase] = useState<AutosarPhase | null>(null);

  // Build React Flow nodes from XState context
  const rfNodes: Node<PhaseNodeData>[] = useMemo(() => {
    return PHASE_SEQUENCE.map((id) => {
      const phase = ctx.phases[id];
      return {
        id,
        type: "phase",
        position: phase.position,
        data: {
          label: phase.label,
          description: phase.description,
          status: phase.status,
          output: phase.output,
          isCurrent: ctx.currentPhase === id,
        },
        draggable: true,
      };
    });
  }, [ctx.phases, ctx.currentPhase]);

  const rfEdges = useMemo(() => buildEdges(), []);

  const [nodes, setNodes, onNodesChange] = useNodesState(rfNodes);
  const [edges, , onEdgesChange] = useEdgesState(rfEdges);

  // Sync XState → React Flow nodes
  useMemo(() => {
    setNodes(rfNodes);
  }, [rfNodes, setNodes]);

  const onNodeClick: NodeMouseHandler = useCallback((_event, node) => {
    setSelectedPhase(node.id as AutosarPhase);
  }, []);

  const handleStart = useCallback(
    (requirements: string) => {
      send({ type: "START", requirements });
    },
    [send]
  );

  const handleReset = useCallback(() => {
    send({ type: "RESET" });
    setSelectedPhase(null);
  }, [send]);

  const selectedPhaseInfo = selectedPhase ? ctx.phases[selectedPhase] : null;

  return (
    <div style={{ width: "100vw", height: "100vh", position: "relative" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.3}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#e9ecef" />
        <Controls position="top-right" />
        <MiniMap
          nodeColor={(n) => {
            const d = n.data as PhaseNodeData;
            if (d.status === "success") return "#198754";
            if (d.status === "running") return "#ffc107";
            if (d.status === "error") return "#dc3545";
            return "#dee2e6";
          }}
          position="bottom-right"
          style={{ borderRadius: 8 }}
        />
      </ReactFlow>

      <ControlPanel
        isRunning={ctx.isRunning}
        currentPhase={
          ctx.currentPhase
            ? PHASE_META[ctx.currentPhase]?.label ?? ctx.currentPhase
            : null
        }
        error={ctx.error}
        onStart={handleStart}
        onReset={handleReset}
      />

      <OutputPanel
        logs={ctx.logs}
        selectedPhaseOutput={selectedPhaseInfo?.output}
        selectedPhaseLabel={selectedPhaseInfo?.label}
      />
    </div>
  );
}
