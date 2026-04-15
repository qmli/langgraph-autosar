# LangGraph AUTOSAR — 工作流模板

> 以 **LangGraph.js** 为核心引擎，结合 **React Flow** 实现 AUTOSAR 开发全流程可视化工作流

![LangGraph.js](https://img.shields.io/badge/LangGraph.js-1.2-green)
![LangChain](https://img.shields.io/badge/LangChain-1.1-yellow)
![React Flow](https://img.shields.io/badge/React_Flow-12-blue)

## 架构概览

```
┌─────────────────────────────────────────────────────────────────┐
│                        React Flow (UI)                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │系统设计   │→│软件架构   │→│组件设计   │→│代码生成   │          │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐          │
│  │BSW 配置  │→│系统集成   │→│测试验证   │→│部署上线   │          │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘          │
├─────────────────────────────────────────────────────────────────┤
│              useAutosarWorkflow Hook (UI 状态管理)               │
│  订阅 LangGraph stream → useReducer → React Flow 节点状态同步    │
├─────────────────────────────────────────────────────────────────┤
│               LangGraph.js StateGraph (工作流编排)               │
│  8 个串联节点，graph.stream() 流式逐阶段输出                      │
│  Annotation reducer 自动合并各阶段 phaseOutputs 上下文           │
├─────────────────────────────────────────────────────────────────┤
│          LLM 后端（OpenAI / DeepSeek / Ollama 本地模型）         │
│  每个节点调用 LLM 生成 AUTOSAR 工件（SWC / ARXML / BSW Config…） │
└─────────────────────────────────────────────────────────────────┘
```

## AUTOSAR 工作流阶段

| # | 阶段 | 说明 |
|---|------|------|
| 1 | **系统设计** | 定义系统需求、ECU 拓扑和通信矩阵 |
| 2 | **软件架构** | 设计 SWC 组合、端口接口和数据类型 |
| 3 | **组件设计** | 定义 Runnable、内部行为和 RTE 事件 |
| 4 | **代码生成** | 生成 ARXML 描述和 C 骨架代码 |
| 5 | **BSW 配置** | 配置 OS、COM、DCM、NvM 等基础模块 |
| 6 | **系统集成** | RTE 生成、BSW 集成和链接 |
| 7 | **测试验证** | 单元测试、集成测试和 HIL 验证 |
| 8 | **部署上线** | ECU 刷写、标定和产线下线 |

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env`，选择一种 LLM 后端并填入对应配置（详见下方[LLM 配置](#llm-配置)）。

### 3. 启动开发服务器

```bash
npm run dev
```

### 4. Mock 模式（无 API Key）

未配置任何有效 API Key 时，应用自动降级为 **Mock 模式** —— 每个阶段以固定延迟（800～2000 ms）返回示例输出，无需任何额外配置。

---

## LLM 配置

通过 `.env` 中的 `VITE_LLM_PROVIDER` 切换后端，支持以下三种：

### OpenAI（默认）

```env
VITE_LLM_PROVIDER=openai
VITE_OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxx
VITE_OPENAI_BASE_URL=https://api.openai.com/v1
VITE_OPENAI_MODEL=gpt-4o
```

> 也可将 `VITE_OPENAI_BASE_URL` 替换为任意兼容 OpenAI 接口的代理地址。

### DeepSeek

```env
VITE_LLM_PROVIDER=deepseek
VITE_DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxx
VITE_DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
VITE_DEEPSEEK_MODEL=deepseek-chat
```

支持模型：`deepseek-chat` / `deepseek-reasoner`

### Ollama（本地）

先在本地安装并启动 [Ollama](https://ollama.com)，拉取所需模型：

```bash
ollama pull qwen3.5:4b
# 或多模态版本
ollama pull qwen3-vl:8b
```

然后配置：

```env
VITE_LLM_PROVIDER=ollama
VITE_OLLAMA_BASE_URL=http://localhost:11434/v1
VITE_OLLAMA_MODEL=qwen3.5:4b
```

> Ollama 无需 API Key，检测到 `VITE_LLM_PROVIDER=ollama` 时自动使用真实模型而非 Mock。

---

## 项目结构

```
src/
├── types/
│   └── autosar.ts              # TypeScript 类型定义（SWC、Port、Runnable 等）
├── graph/
│   └── autosarGraph.ts         # LangGraph.js StateGraph（8 节点串联）
│                               # getLLM() 支持 OpenAI / DeepSeek / Ollama
│                               # 导出 streamAutosarWorkflow 异步生成器
├── hooks/
│   └── useAutosarWorkflow.ts   # UI 状态 Hook（useReducer + 订阅 LangGraph 流）
├── machines/
│   └── autosarWorkflow.ts      # PHASE_SEQUENCE / PHASE_META / 初始状态常量
├── components/
│   ├── WorkflowCanvas.tsx      # React Flow 主画布
│   ├── nodes/
│   │   ├── PhaseNode.tsx       # 自定义阶段节点（状态色 + 输出展开）
│   │   └── index.ts
│   ├── edges/
│   │   └── AnimatedEdge.tsx    # 动画连线
│   └── panels/
│       ├── ControlPanel.tsx    # 控制面板（需求输入 + 执行按钮）
│       └── OutputPanel.tsx     # 底部输出面板（日志 + 阶段详情）
├── App.tsx
├── main.tsx
└── vite-env.d.ts               # 环境变量类型声明
```

---

## 技术栈说明

### LangGraph.js (`@langchain/langgraph` 1.x)

- `StateGraph` + `Annotation` 构建 8 节点串联工作流
- `Annotation` reducer 自动合并各阶段 `phaseOutputs`，前序输出自动注入后续 Prompt
- `graph.stream({ streamMode: "updates" })` 流式逐节点推送，实时驱动 UI 状态

### LangChain OpenAI (`@langchain/openai` 1.x)

- `ChatOpenAI` 统一封装三种后端（OpenAI / DeepSeek / Ollama），均使用 OpenAI 兼容接口
- 消息使用 `@langchain/core/messages` 的 `SystemMessage` / `HumanMessage` 强类型类

### React Flow (`@xyflow/react` 12)

- 可视化展示 8 个 AUTOSAR 工作流阶段节点
- 自定义节点 (`PhaseNode`) 实时反映执行状态（idle / running / success / error）
- 支持拖拽、缩放、小地图

### useAutosarWorkflow Hook

- 封装 LangGraph 流式调用与 `useReducer` 状态管理
- 每个 `WorkflowChunk` 到达时同步更新对应阶段状态，驱动 React Flow 节点重渲染
- 支持中断（`abortRef`）和重置

---

## 扩展建议

- **并行阶段**: 在 `StateGraph` 中添加 fan-out/fan-in 边，允许独立阶段并发执行
- **人工审核**: 配合 LangGraph `interrupt()` 在关键阶段暂停等待用户确认
- **ARXML 导出**: 收集各阶段的 ARXML 片段，组装为完整的工程文件
- **多 Agent**: 为不同阶段配置专属 System Prompt 或工具集（BSW 专家、诊断专家等）
- **持久化**: 集成 LangGraph `MemorySaver` checkpointer 实现工作流断点续传

## License

MIT
