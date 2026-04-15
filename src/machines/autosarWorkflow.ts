import type { AutosarPhase, PhaseStatus, WorkflowState } from "../types/autosar";

// ============================================================
// AUTOSAR 工作流阶段定义 & 默认布局
// ============================================================

export const PHASE_SEQUENCE: AutosarPhase[] = [
  "systemDesign",
  "swArchitecture",
  "componentDesign",
  "codeGeneration",
  "bswConfig",
  "integration",
  "testing",
  "deployment",
];

export const PHASE_META: Record<
  AutosarPhase,
  { label: string; description: string }
> = {
  systemDesign: {
    label: "系统设计",
    description: "定义系统需求、ECU 拓扑和通信矩阵",
  },
  swArchitecture: {
    label: "软件架构",
    description: "设计 SWC 组合、端口接口和数据类型",
  },
  componentDesign: {
    label: "组件设计",
    description: "定义 Runnable、内部行为和 RTE 事件",
  },
  codeGeneration: {
    label: "代码生成",
    description: "生成 ARXML 描述和 C 骨架代码",
  },
  bswConfig: {
    label: "BSW 配置",
    description: "配置 OS、COM、DCM、NvM 等基础模块",
  },
  integration: {
    label: "系统集成",
    description: "RTE 生成、BSW 集成和链接",
  },
  testing: {
    label: "测试验证",
    description: "单元测试、集成测试和 HIL 验证",
  },
  deployment: {
    label: "部署上线",
    description: "ECU 刷写、标定和产线下线",
  },
};

// ============================================================
// 创建初始工作流状态
// ============================================================

function buildInitialPhases(): WorkflowState["phases"] {
  const GAP_X = 300;
  const GAP_Y = 0;
  const phases = {} as WorkflowState["phases"];

  PHASE_SEQUENCE.forEach((id, i) => {
    // 布局: 两行四列
    const col = i % 4;
    const row = Math.floor(i / 4);
    phases[id] = {
      id,
      label: PHASE_META[id].label,
      description: PHASE_META[id].description,
      position: { x: 80 + col * GAP_X, y: 80 + row * 200 + GAP_Y },
      status: "idle" as PhaseStatus,
    };
  });

  return phases;
}

export function createInitialWorkflowState(): WorkflowState {
  return {
    currentPhase: null,
    phases: buildInitialPhases(),
    logs: [],
    requirements: "",
    arxmlSnippets: {},
    swComponents: [],
    ecus: [],
    isRunning: false,
  };
}

// ============================================================
// (XState 机器已移除，工作流由 LangGraph 驱动，UI 状态由 useAutosarWorkflow hook 管理)
// ============================================================
