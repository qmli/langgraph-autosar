import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { PhaseStatus } from "../../types/autosar";

export interface PhaseNodeData {
  label: string;
  description: string;
  status: PhaseStatus;
  output?: string;
  isCurrent: boolean;
  [key: string]: unknown;
}

const STATUS_STYLES: Record<PhaseStatus, { bg: string; border: string; icon: string }> = {
  idle:    { bg: "#f8f9fa", border: "#dee2e6", icon: "⏳" },
  running: { bg: "#fff3cd", border: "#ffc107", icon: "⚙️" },
  success: { bg: "#d1e7dd", border: "#198754", icon: "✅" },
  error:   { bg: "#f8d7da", border: "#dc3545", icon: "❌" },
  skipped: { bg: "#e2e3e5", border: "#6c757d", icon: "⏭️" },
};

function PhaseNode({ data }: NodeProps & { data: PhaseNodeData }) {
  const s = STATUS_STYLES[data.status] ?? STATUS_STYLES.idle;
  const highlight = data.isCurrent ? "0 0 0 3px #0d6efd44" : "none";

  return (
    <div
      style={{
        background: s.bg,
        border: `2px solid ${s.border}`,
        borderRadius: 12,
        padding: "12px 18px",
        minWidth: 200,
        maxWidth: 260,
        boxShadow: highlight,
        transition: "all .3s ease",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <Handle type="target" position={Position.Left} />

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 20 }}>{s.icon}</span>
        <strong style={{ fontSize: 14 }}>{data.label}</strong>
      </div>

      <div style={{ fontSize: 11, color: "#555", marginTop: 6, lineHeight: 1.4 }}>
        {data.description}
      </div>

      {data.status === "running" && (
        <div
          style={{
            marginTop: 8,
            height: 3,
            borderRadius: 2,
            background: `linear-gradient(90deg, ${s.border} 30%, transparent 30%)`,
            animation: "pulse 1.2s infinite",
          }}
        />
      )}

      {data.output && (
        <details style={{ marginTop: 8, fontSize: 11 }}>
          <summary style={{ cursor: "pointer", color: "#0d6efd" }}>
            查看输出
          </summary>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              maxHeight: 200,
              overflow: "auto",
              background: "#fff",
              padding: 8,
              borderRadius: 6,
              marginTop: 4,
              border: "1px solid #dee2e6",
              fontSize: 10,
              lineHeight: 1.5,
            }}
          >
            {data.output}
          </pre>
        </details>
      )}

      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export default memo(PhaseNode);
