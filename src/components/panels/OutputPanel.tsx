import type { LogEntry } from "../../types/autosar";
import { PHASE_META } from "../../machines/autosarWorkflow";
import type { AutosarPhase } from "../../types/autosar";

interface OutputPanelProps {
  logs: LogEntry[];
  selectedPhaseOutput?: string;
  selectedPhaseLabel?: string;
}

const LEVEL_COLOR: Record<string, string> = {
  info: "#0d6efd",
  warn: "#ffc107",
  error: "#dc3545",
};

export default function OutputPanel({
  logs,
  selectedPhaseOutput,
  selectedPhaseLabel,
}: OutputPanelProps) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 16,
        left: 16,
        right: 16,
        zIndex: 10,
        background: "#fff",
        borderRadius: 12,
        boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
        fontFamily: "system-ui, sans-serif",
        maxHeight: 280,
        display: "flex",
        overflow: "hidden",
      }}
    >
      {/* Log panel */}
      <div
        style={{
          flex: 1,
          padding: 16,
          overflow: "auto",
          borderRight: "1px solid #dee2e6",
        }}
      >
        <h4 style={{ margin: "0 0 8px", fontSize: 13 }}>📋 执行日志</h4>
        {logs.length === 0 ? (
          <div style={{ fontSize: 12, color: "#999" }}>暂无日志</div>
        ) : (
          <div style={{ fontSize: 11, lineHeight: 1.8 }}>
            {logs.map((log, i) => (
              <div key={i} style={{ display: "flex", gap: 8 }}>
                <span style={{ color: "#999", minWidth: 60 }}>
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
                <span
                  style={{
                    color: LEVEL_COLOR[log.level],
                    fontWeight: 600,
                    minWidth: 40,
                    textTransform: "uppercase",
                  }}
                >
                  {log.level}
                </span>
                <span style={{ color: "#495057", minWidth: 80 }}>
                  [{PHASE_META[log.phase as AutosarPhase]?.label ?? log.phase}]
                </span>
                <span>{log.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Phase output panel */}
      <div style={{ flex: 1, padding: 16, overflow: "auto" }}>
        <h4 style={{ margin: "0 0 8px", fontSize: 13 }}>
          📄 {selectedPhaseLabel ?? "阶段输出"}
        </h4>
        {selectedPhaseOutput ? (
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: 11,
              lineHeight: 1.6,
              margin: 0,
              color: "#212529",
            }}
          >
            {selectedPhaseOutput}
          </pre>
        ) : (
          <div style={{ fontSize: 12, color: "#999" }}>
            点击节点查看详细输出
          </div>
        )}
      </div>
    </div>
  );
}
