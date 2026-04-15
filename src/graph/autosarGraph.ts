import { ChatOpenAI } from "@langchain/openai";
import { StateGraph, Annotation, END, START } from "@langchain/langgraph/web";
import type { AutosarPhase, GraphState } from "../types/autosar";
import { PHASE_META } from "../machines/autosarWorkflow";

// ============================================================
// LangGraph State Annotation
// ============================================================

const AutosarAnnotation = Annotation.Root({
  requirements: Annotation<string>,
  currentPhase: Annotation<AutosarPhase>,
  swComponents: Annotation<GraphState["swComponents"]>,
  ecus: Annotation<GraphState["ecus"]>,
  arxmlSnippets: Annotation<Record<string, string>>,
  phaseOutputs: Annotation<Record<string, string>>,
  error: Annotation<string | undefined>,
});

// ============================================================
// LLM 实例
// ============================================================

function getLLM() {
  return new ChatOpenAI({
    modelName: import.meta.env.VITE_OPENAI_MODEL || "gpt-4o",
    openAIApiKey: import.meta.env.VITE_OPENAI_API_KEY,
    configuration: {
      baseURL: import.meta.env.VITE_OPENAI_BASE_URL || undefined,
    },
    temperature: 0.3,
  });
}

// ============================================================
// Prompt 模板
// ============================================================

const SYSTEM_PROMPT = `你是一位资深 AUTOSAR 架构师和嵌入式系统专家。
你精通 AUTOSAR Classic Platform 和 Adaptive Platform，
熟悉 SWC 设计、BSW 配置、RTE 生成、ARXML 规范和 MCAL 驱动开发。

请根据用户需求和当前阶段，给出专业、可操作的输出。
输出应包含具体的 AUTOSAR 工件描述（如 SWC、Port、Interface、Runnable 等）。
如需生成 ARXML，请使用正确的 AUTOSAR schema 格式。`;

function buildPhasePrompt(phase: AutosarPhase, state: GraphState): string {
  const meta = PHASE_META[phase];
  const previousOutputs = Object.entries(state.phaseOutputs)
    .map(([k, v]) => `### ${PHASE_META[k as AutosarPhase]?.label ?? k}\n${v}`)
    .join("\n\n");

  return `# 当前阶段: ${meta.label}
${meta.description}

## 用户需求
${state.requirements}

${previousOutputs ? `## 前序阶段产出\n${previousOutputs}` : ""}

请为"${meta.label}"阶段提供详细的输出，包括：
1. 本阶段的关键决策和设计内容
2. 生成的 AUTOSAR 工件（SWC / Port / Interface / Runnable / ARXML 片段等）
3. 对后续阶段的建议和约束

直接输出内容，不要重复问题。`;
}

// ============================================================
// Graph Node：执行单阶段
// ============================================================

async function executePhaseNode(
  state: typeof AutosarAnnotation.State
): Promise<Partial<typeof AutosarAnnotation.State>> {
  const llm = getLLM();
  const prompt = buildPhasePrompt(state.currentPhase, state as GraphState);

  const response = await llm.invoke([
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: prompt },
  ]);

  const output = typeof response.content === "string"
    ? response.content
    : JSON.stringify(response.content);

  return {
    phaseOutputs: {
      ...state.phaseOutputs,
      [state.currentPhase]: output,
    },
  };
}

// ============================================================
// 构建 Graph（每次调用只执行一个阶段）
// ============================================================

function buildSinglePhaseGraph() {
  const graph = new StateGraph(AutosarAnnotation)
    .addNode("executePhase", executePhaseNode)
    .addEdge(START, "executePhase")
    .addEdge("executePhase", END);

  return graph.compile();
}

// ============================================================
// Public API：供 XState 调用
// ============================================================

let _compiledGraph: ReturnType<typeof buildSinglePhaseGraph> | null = null;

function getGraph() {
  if (!_compiledGraph) {
    _compiledGraph = buildSinglePhaseGraph();
  }
  return _compiledGraph;
}

/**
 * 运行 AUTOSAR 工作流的单个阶段
 * @param phase  当前阶段 ID
 * @param state  上下文状态
 * @returns      该阶段的 LLM 输出
 */
export async function runAutosarGraph(
  phase: AutosarPhase,
  state: GraphState
): Promise<string> {
  const graph = getGraph();

  const result = await graph.invoke({
    ...state,
    currentPhase: phase,
  });

  return result.phaseOutputs[phase] ?? "";
}

// ============================================================
// Mock 模式（无 API Key 时使用）
// ============================================================

export async function runAutosarGraphMock(
  phase: AutosarPhase,
  _state: GraphState
): Promise<string> {
  const meta = PHASE_META[phase];
  // 模拟延迟
  await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));

  return `## ${meta.label} — 模拟输出

### 概述
本阶段已完成对「${_state.requirements}」项目的${meta.label}分析。

### 产出工件
- **SWC**: SwcExample_${phase}
- **Port**: P_${phase}_Out (Provided), R_${phase}_In (Required)
- **Interface**: If_${phase}_Data
- **Runnable**: RE_${phase}_Main (10ms 周期)

### ARXML 片段
\`\`\`xml
<AUTOSAR>
  <AR-PACKAGES>
    <AR-PACKAGE>
      <SHORT-NAME>${phase}</SHORT-NAME>
      <ELEMENTS>
        <APPLICATION-SW-COMPONENT-TYPE>
          <SHORT-NAME>SwcExample_${phase}</SHORT-NAME>
        </APPLICATION-SW-COMPONENT-TYPE>
      </ELEMENTS>
    </AR-PACKAGE>
  </AR-PACKAGES>
</AUTOSAR>
\`\`\`

### 后续建议
建议在下一阶段关注接口一致性和时序约束。`;
}
