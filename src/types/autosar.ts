// ============================================================
// AUTOSAR Workflow Types
// ============================================================

/** AUTOSAR 工作流阶段 */
export type AutosarPhase =
  | "systemDesign"
  | "swArchitecture"
  | "componentDesign"
  | "codeGeneration"
  | "bswConfig"
  | "integration"
  | "testing"
  | "deployment";

/** 阶段执行状态 */
export type PhaseStatus = "idle" | "running" | "success" | "error" | "skipped";

/** 单个阶段的元数据 */
export interface PhaseInfo {
  id: AutosarPhase;
  label: string;
  description: string;
  /** 阶段在 React Flow 画布上的位置 */
  position: { x: number; y: number };
  status: PhaseStatus;
  /** LLM 产生的输出摘要 */
  output?: string;
}

/** 阶段之间的连线 */
export interface PhaseEdge {
  source: AutosarPhase;
  target: AutosarPhase;
  label?: string;
}

// ---- AUTOSAR Domain Models ----

/** SWC（软件组件）定义 */
export interface SoftwareComponent {
  name: string;
  type: "Application" | "SensorActuator" | "Service" | "CDD";
  ports: PortDefinition[];
  runnables: RunnableEntity[];
}

export interface PortDefinition {
  name: string;
  direction: "provided" | "required";
  interface: string;
}

export interface RunnableEntity {
  name: string;
  trigger: "TimingEvent" | "DataReceivedEvent" | "InitEvent";
  periodMs?: number;
}

/** BSW 模块配置 */
export interface BswModuleConfig {
  module: string;
  parameters: Record<string, string | number | boolean>;
}

/** ECU 描述 */
export interface EcuDescription {
  name: string;
  microcontroller: string;
  swComponents: string[];
  bswModules: string[];
}

// ---- Workflow State (shared across XState / LangGraph / React) ----

/** 全局工作流状态 */
export interface WorkflowState {
  /** 当前活跃阶段 */
  currentPhase: AutosarPhase | null;
  /** 各阶段状态映射 */
  phases: Record<AutosarPhase, PhaseInfo>;
  /** 执行日志 */
  logs: LogEntry[];
  /** 用户输入的需求描述 */
  requirements: string;
  /** AI 生成的 ARXML 片段 */
  arxmlSnippets: Record<string, string>;
  /** SWC 列表 */
  swComponents: SoftwareComponent[];
  /** ECU 描述 */
  ecus: EcuDescription[];
  /** 是否正在执行 */
  isRunning: boolean;
  /** 错误信息 */
  error?: string;
}

export interface LogEntry {
  timestamp: number;
  phase: AutosarPhase;
  level: "info" | "warn" | "error";
  message: string;
}

// ---- LangGraph Channel State ----

export interface GraphState {
  requirements: string;
  currentPhase: AutosarPhase;
  swComponents: SoftwareComponent[];
  ecus: EcuDescription[];
  arxmlSnippets: Record<string, string>;
  phaseOutputs: Record<string, string>;
  error?: string;
}
