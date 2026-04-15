import { setup, assign, fromPromise } from "xstate";
import type {
  AutosarPhase,
  PhaseStatus,
  WorkflowState,
  LogEntry,
} from "../types/autosar";
import { runAutosarGraph, runAutosarGraphMock } from "../graph/autosarGraph";

/** 无 API Key 时自动降级为 Mock 模式 */
const hasApiKey = !!import.meta.env.VITE_OPENAI_API_KEY;
const executeGraphFn = hasApiKey ? runAutosarGraph : runAutosarGraphMock;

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
// XState Machine
// ============================================================

type WorkflowContext = WorkflowState;

type WorkflowEvents =
  | { type: "START"; requirements: string }
  | { type: "PHASE_COMPLETE"; phase: AutosarPhase; output: string }
  | { type: "PHASE_ERROR"; phase: AutosarPhase; error: string }
  | { type: "RESET" }
  | { type: "SKIP_PHASE"; phase: AutosarPhase };

/** 执行单个阶段（调用 LangGraph） */
const executePhase = fromPromise<
  { phase: AutosarPhase; output: string },
  { phase: AutosarPhase; context: WorkflowContext }
>(async ({ input }) => {
  const result = await executeGraphFn(input.phase, {
    requirements: input.context.requirements,
    currentPhase: input.phase,
    swComponents: input.context.swComponents,
    ecus: input.context.ecus,
    arxmlSnippets: input.context.arxmlSnippets,
    phaseOutputs: Object.fromEntries(
      Object.entries(input.context.phases)
        .filter(([, v]) => v.output)
        .map(([k, v]) => [k, v.output!])
    ),
  });
  return { phase: input.phase, output: result };
});

function addLog(
  logs: LogEntry[],
  phase: AutosarPhase,
  level: LogEntry["level"],
  message: string
): LogEntry[] {
  return [...logs, { timestamp: Date.now(), phase, level, message }];
}

export const autosarWorkflowMachine = setup({
  types: {
    context: {} as WorkflowContext,
    events: {} as WorkflowEvents,
  },
  actors: {
    executePhase,
  },
}).createMachine({
  id: "autosarWorkflow",
  initial: "idle",
  context: createInitialWorkflowState(),

  states: {
    idle: {
      on: {
        START: {
          target: "running",
          actions: assign({
            requirements: ({ event }) => event.requirements,
            isRunning: () => true,
            error: () => undefined,
            logs: () => [],
            phases: () => buildInitialPhases(),
            arxmlSnippets: () => ({}),
            swComponents: () => [],
            ecus: () => [],
          }),
        },
      },
    },

    running: {
      initial: "systemDesign",
      states: {
        systemDesign: {
          entry: assign({
            currentPhase: () => "systemDesign" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "systemDesign", "running"),
            logs: ({ context }) =>
              addLog(context.logs, "systemDesign", "info", "开始系统设计阶段…"),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "systemDesign" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "swArchitecture",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "systemDesign",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(
                    context.logs,
                    "systemDesign",
                    "info",
                    "系统设计完成"
                  ),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "systemDesign", "error"),
                error: ({ event }) => String(event.error),
                logs: ({ context, event }) =>
                  addLog(
                    context.logs,
                    "systemDesign",
                    "error",
                    String(event.error)
                  ),
              }),
            },
          },
        },

        swArchitecture: {
          entry: assign({
            currentPhase: () => "swArchitecture" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "swArchitecture", "running"),
            logs: ({ context }) =>
              addLog(
                context.logs,
                "swArchitecture",
                "info",
                "开始软件架构设计…"
              ),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "swArchitecture" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "componentDesign",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "swArchitecture",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(
                    context.logs,
                    "swArchitecture",
                    "info",
                    "软件架构设计完成"
                  ),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "swArchitecture", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        componentDesign: {
          entry: assign({
            currentPhase: () => "componentDesign" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "componentDesign", "running"),
            logs: ({ context }) =>
              addLog(
                context.logs,
                "componentDesign",
                "info",
                "开始组件设计…"
              ),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "componentDesign" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "codeGeneration",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "componentDesign",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(
                    context.logs,
                    "componentDesign",
                    "info",
                    "组件设计完成"
                  ),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "componentDesign", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        codeGeneration: {
          entry: assign({
            currentPhase: () => "codeGeneration" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "codeGeneration", "running"),
            logs: ({ context }) =>
              addLog(
                context.logs,
                "codeGeneration",
                "info",
                "开始代码生成…"
              ),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "codeGeneration" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "bswConfig",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "codeGeneration",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(
                    context.logs,
                    "codeGeneration",
                    "info",
                    "代码生成完成"
                  ),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "codeGeneration", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        bswConfig: {
          entry: assign({
            currentPhase: () => "bswConfig" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "bswConfig", "running"),
            logs: ({ context }) =>
              addLog(context.logs, "bswConfig", "info", "开始 BSW 配置…"),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "bswConfig" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "integration",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "bswConfig",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(context.logs, "bswConfig", "info", "BSW 配置完成"),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "bswConfig", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        integration: {
          entry: assign({
            currentPhase: () => "integration" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "integration", "running"),
            logs: ({ context }) =>
              addLog(context.logs, "integration", "info", "开始系统集成…"),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "integration" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "testing",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "integration",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(context.logs, "integration", "info", "系统集成完成"),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "integration", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        testing: {
          entry: assign({
            currentPhase: () => "testing" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "testing", "running"),
            logs: ({ context }) =>
              addLog(context.logs, "testing", "info", "开始测试验证…"),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "testing" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "deployment",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "testing",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(context.logs, "testing", "info", "测试验证完成"),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "testing", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },

        deployment: {
          entry: assign({
            currentPhase: () => "deployment" as AutosarPhase,
            phases: ({ context }) =>
              updatePhaseStatus(context.phases, "deployment", "running"),
            logs: ({ context }) =>
              addLog(context.logs, "deployment", "info", "开始部署上线…"),
          }),
          invoke: {
            src: "executePhase",
            input: ({ context }) => ({
              phase: "deployment" as AutosarPhase,
              context,
            }),
            onDone: {
              target: "#autosarWorkflow.done",
              actions: assign({
                phases: ({ context, event }) =>
                  updatePhaseOutput(
                    context.phases,
                    "deployment",
                    "success",
                    event.output.output
                  ),
                logs: ({ context }) =>
                  addLog(context.logs, "deployment", "info", "部署上线完成"),
              }),
            },
            onError: {
              target: "#autosarWorkflow.error",
              actions: assign({
                phases: ({ context }) =>
                  updatePhaseStatus(context.phases, "deployment", "error"),
                error: ({ event }) => String(event.error),
              }),
            },
          },
        },
      },
    },

    done: {
      entry: assign({
        isRunning: () => false,
        currentPhase: () => null,
      }),
      on: {
        RESET: { target: "idle", actions: assign(createInitialWorkflowState) },
        START: {
          target: "running",
          actions: assign({
            requirements: ({ event }) => event.requirements,
            isRunning: () => true,
            error: () => undefined,
            logs: () => [],
            phases: () => buildInitialPhases(),
          }),
        },
      },
    },

    error: {
      entry: assign({ isRunning: () => false }),
      on: {
        RESET: { target: "idle", actions: assign(createInitialWorkflowState) },
        START: {
          target: "running",
          actions: assign({
            requirements: ({ event }) => event.requirements,
            isRunning: () => true,
            error: () => undefined,
            logs: () => [],
            phases: () => buildInitialPhases(),
          }),
        },
      },
    },
  },
});

// ============================================================
// Helpers
// ============================================================

function updatePhaseStatus(
  phases: WorkflowState["phases"],
  id: AutosarPhase,
  status: PhaseStatus
): WorkflowState["phases"] {
  return { ...phases, [id]: { ...phases[id], status } };
}

function updatePhaseOutput(
  phases: WorkflowState["phases"],
  id: AutosarPhase,
  status: PhaseStatus,
  output: string
): WorkflowState["phases"] {
  return { ...phases, [id]: { ...phases[id], status, output } };
}
