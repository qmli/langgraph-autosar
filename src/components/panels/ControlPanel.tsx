import { useState } from "react";

interface ControlPanelProps {
  isRunning: boolean;
  currentPhase: string | null;
  error?: string;
  onStart: (requirements: string) => void;
  onReset: () => void;
}

const EXAMPLE_REQUIREMENTS = `设计一个电动汽车 BMS（电池管理系统）的 AUTOSAR 软件架构：
- 包含电压采集 SWC、温度监控 SWC、SOC 估算 SWC、均衡控制 SWC
- 通过 CAN 总线与 VCU 通信
- 支持 UDS 诊断（0x22 / 0x2E / 0x14 / 0x19）
- 使用 NvM 存储故障码和标定参数
- 目标 MCU: Infineon TC397`;

export default function ControlPanel({
  isRunning,
  currentPhase,
  error,
  onStart,
  onReset,
}: ControlPanelProps) {
  const [requirements, setRequirements] = useState(EXAMPLE_REQUIREMENTS);

  return (
    <div
      style={{
        position: "absolute",
        top: 16,
        left: 16,
        zIndex: 10,
        background: "#fff",
        borderRadius: 12,
        padding: 20,
        width: 360,
        boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
        fontFamily: "system-ui, sans-serif",
        maxHeight: "calc(100vh - 32px)",
        overflow: "auto",
      }}
    >
      <h2 style={{ margin: "0 0 4px", fontSize: 18 }}>
        🚗 AUTOSAR 工作流
      </h2>
      <p style={{ margin: "0 0 12px", fontSize: 12, color: "#666" }}>
        React Flow + XState + LangGraph.js
      </p>

      <label style={{ fontSize: 12, fontWeight: 600 }}>需求描述</label>
      <textarea
        value={requirements}
        onChange={(e) => setRequirements(e.target.value)}
        disabled={isRunning}
        rows={8}
        style={{
          width: "100%",
          marginTop: 4,
          padding: 10,
          borderRadius: 8,
          border: "1px solid #dee2e6",
          fontSize: 12,
          lineHeight: 1.6,
          resize: "vertical",
          fontFamily: "inherit",
          boxSizing: "border-box",
        }}
      />

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button
          onClick={() => onStart(requirements)}
          disabled={isRunning || !requirements.trim()}
          style={{
            flex: 1,
            padding: "10px 0",
            borderRadius: 8,
            border: "none",
            background: isRunning ? "#6c757d" : "#0d6efd",
            color: "#fff",
            fontWeight: 600,
            fontSize: 14,
            cursor: isRunning ? "not-allowed" : "pointer",
          }}
        >
          {isRunning ? "⚙️ 执行中…" : "▶️ 开始执行"}
        </button>
        <button
          onClick={onReset}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "1px solid #dee2e6",
            background: "#fff",
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          🔄
        </button>
      </div>

      {currentPhase && (
        <div
          style={{
            marginTop: 12,
            padding: "8px 12px",
            background: "#fff3cd",
            borderRadius: 8,
            fontSize: 12,
          }}
        >
          当前阶段: <strong>{currentPhase}</strong>
        </div>
      )}

      {error && (
        <div
          style={{
            marginTop: 12,
            padding: "8px 12px",
            background: "#f8d7da",
            borderRadius: 8,
            fontSize: 12,
            color: "#842029",
          }}
        >
          ❌ {error}
        </div>
      )}
    </div>
  );
}
