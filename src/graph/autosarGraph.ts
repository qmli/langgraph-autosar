import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { StateGraph, Annotation, END, START } from "@langchain/langgraph/web";
import type { Pregel } from "@langchain/langgraph/web";
import type { AutosarPhase } from "../types/autosar";
import { PHASE_META, PHASE_SEQUENCE } from "../machines/autosarWorkflow";

// ============================================================
// LangGraph State Annotation
// ============================================================

const AutosarAnnotation = Annotation.Root({
  requirements: Annotation<string>,
  phaseOutputs: Annotation<Record<string, string>>({
    reducer: (existing, update) => ({ ...existing, ...update }),
    default: () => ({}),
  }),
});

// ============================================================
// LLM 实例（支持 OpenAI / DeepSeek / Ollama）
// ============================================================

type LLMProvider = "openai" | "deepseek" | "ollama";

function getLLM() {
  const provider = (import.meta.env.VITE_LLM_PROVIDER || "openai") as LLMProvider;

  if (provider === "deepseek") {
    return new ChatOpenAI({
      model: import.meta.env.VITE_DEEPSEEK_MODEL || "deepseek-chat",
      apiKey: import.meta.env.VITE_DEEPSEEK_API_KEY,
      configuration: {
        baseURL: import.meta.env.VITE_DEEPSEEK_BASE_URL || "https://api.deepseek.com/v1",
      },
      temperature: 0.3,
    });
  }

  if (provider === "ollama") {
    // Ollama 兼容 OpenAI API，使用 "ollama" 作为占位 key
    return new ChatOpenAI({
      model: import.meta.env.VITE_OLLAMA_MODEL || "qwen3.5:4b",
      apiKey: "ollama",
      configuration: {
        baseURL: import.meta.env.VITE_OLLAMA_BASE_URL || "http://localhost:11434/v1",
      },
      temperature: 0.3,
    });
  }

  // 默认：OpenAI
  return new ChatOpenAI({
    model: import.meta.env.VITE_OPENAI_MODEL || "gpt-4o",
    apiKey: import.meta.env.VITE_OPENAI_API_KEY,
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

function buildPhasePrompt(
  phase: AutosarPhase,
  state: typeof AutosarAnnotation.State
): string {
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
// 阶段节点工厂：每个 AUTOSAR 阶段对应一个 LangGraph 节点
// ============================================================

function makePhaseNode(phase: AutosarPhase) {
  return async function (
    state: typeof AutosarAnnotation.State
  ): Promise<Partial<typeof AutosarAnnotation.State>> {
    const llm = getLLM();
    const response = await llm.invoke([
      new SystemMessage(SYSTEM_PROMPT),
      new HumanMessage(buildPhasePrompt(phase, state)),
    ]);
    const output =
      typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);
    return { phaseOutputs: { [phase]: output } };
  };
}

// ============================================================
// 构建完整 AUTOSAR 工作流 Graph（8 个阶段串联）
// ============================================================

function buildAutosarGraph() {
  return new StateGraph(AutosarAnnotation)
    .addNode("systemDesign",    makePhaseNode("systemDesign"))
    .addNode("swArchitecture",  makePhaseNode("swArchitecture"))
    .addNode("componentDesign", makePhaseNode("componentDesign"))
    .addNode("codeGeneration",  makePhaseNode("codeGeneration"))
    .addNode("bswConfig",       makePhaseNode("bswConfig"))
    .addNode("integration",     makePhaseNode("integration"))
    .addNode("testing",         makePhaseNode("testing"))
    .addNode("deployment",      makePhaseNode("deployment"))
    .addEdge(START,              "systemDesign")
    .addEdge("systemDesign",     "swArchitecture")
    .addEdge("swArchitecture",   "componentDesign")
    .addEdge("componentDesign",  "codeGeneration")
    .addEdge("codeGeneration",   "bswConfig")
    .addEdge("bswConfig",        "integration")
    .addEdge("integration",      "testing")
    .addEdge("testing",          "deployment")
    .addEdge("deployment",       END)
    .compile();
}

// Pregel 是 CompiledStateGraph 的基类，持有 stream / invoke 等方法。
// TypeScript 5.x 在深层泛型继承链中有时无法从 CompiledStateGraph 推导出 Pregel 的方法，
// 因此显式标注为 Pregel<any, any> 以保证类型正确。
let _compiledGraph: Pregel<any, any> | null = null;

function getGraph(): Pregel<any, any> {
  if (!_compiledGraph) _compiledGraph = buildAutosarGraph() as unknown as Pregel<any, any>;
  return _compiledGraph;
}

// ============================================================
// Public API：流式执行完整工作流，逐阶段 yield 结果
// ============================================================

export interface WorkflowChunk {
  phase: AutosarPhase;
  output: string;
}

export async function* streamAutosarWorkflow(
  requirements: string
): AsyncGenerator<WorkflowChunk> {
  const graph = getGraph();
  const stream = await graph.stream(
    { requirements, phaseOutputs: {} },
    { streamMode: "updates" }
  );
  for await (const chunk of stream) {
    for (const [nodeName, update] of Object.entries(
      chunk as Record<string, Partial<typeof AutosarAnnotation.State>>
    )) {
      if (PHASE_SEQUENCE.includes(nodeName as AutosarPhase)) {
        const phase = nodeName as AutosarPhase;
        const output = update?.phaseOutputs?.[phase] ?? "";
        yield { phase, output };
      }
    }
  }
}

// ============================================================
// Mock 模式（无 API Key 时使用）
// ============================================================

export async function* streamAutosarWorkflowMock(
  requirements: string
): AsyncGenerator<WorkflowChunk> {
  for (const phase of PHASE_SEQUENCE) {
    await new Promise<void>((r) => setTimeout(r, 800 + Math.random() * 1200));
    const meta = PHASE_META[phase];
    yield {
      phase,
      output: `## ${meta.label} — 模拟输出

### 概述
本阶段已完成对「${requirements}」项目的 ${meta.label} 分析。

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
建议在下一阶段关注接口一致性和时序约束。`,
    };
  }
}
