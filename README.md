# LangGraph AUTOSAR — 工作流模板

> **React Flow** + **XState** + **LangGraph.js** 驱动的 AUTOSAR 开发全流程可视化工作流

![Tech Stack](https://img.shields.io/badge/React_Flow-12-blue)
![Tech Stack](https://img.shields.io/badge/XState-5-orange)
![Tech Stack](https://img.shields.io/badge/LangGraph.js-0.2-green)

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
│                  XState v5 (状态机编排)                          │
│  idle → running[phase1 → phase2 → ... → phase8] → done/error  │
├─────────────────────────────────────────────────────────────────┤
│               LangGraph.js (AI Agent 执行)                      │
│  每个阶段调用 LLM 生成 AUTOSAR 工件（SWC/ARXML/BSW Config…）     │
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

编辑 `.env` 文件，填入 OpenAI API Key（或兼容 API）：

```
VITE_OPENAI_API_KEY=sk-your-key
VITE_OPENAI_BASE_URL=https://api.openai.com/v1
VITE_OPENAI_MODEL=gpt-4o
```

### 3. 启动开发服务器

```bash
npm run dev
```

### 4. 使用 Mock 模式（无 API Key）

如果没有 API Key，可以将 `src/machines/autosarWorkflow.ts` 中的 `runAutosarGraph` 替换为 `runAutosarGraphMock`：

```ts
import { runAutosarGraphMock as runAutosarGraph } from "../graph/autosarGraph";
```

## 项目结构

```
src/
├── types/
│   └── autosar.ts              # TypeScript 类型定义（SWC、Port、Runnable 等）
├── machines/
│   └── autosarWorkflow.ts      # XState v5 状态机（8 阶段顺序执行）
├── graph/
│   └── autosarGraph.ts         # LangGraph.js 工作流（LLM 调用 + Mock）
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
├── App.css
├── main.tsx
└── vite-env.d.ts
```

## 技术栈说明

### React Flow (`@xyflow/react`)
- 可视化展示 AUTOSAR 工作流的 8 个阶段
- 自定义节点 (`PhaseNode`) 实时反映执行状态
- 支持拖拽、缩放、小地图

### XState v5
- 定义完整的工作流状态机：`idle → running → done/error`
- 每个阶段作为子状态，通过 `invoke` 调用 LangGraph
- 自动管理阶段转换、错误处理和日志记录

### LangGraph.js
- 每个阶段封装为 Graph Node，调用 LLM 生成 AUTOSAR 工件
- 使用 `Annotation` 管理图状态（需求、SWC、ARXML 等）
- 支持上下文传递：前序阶段的输出自动注入后续阶段的 prompt

## 扩展建议

- **并行阶段**: 修改 XState 机器为 parallel states，允许独立阶段并发执行
- **人工审核**: 在关键阶段（如代码生成）加入 `waitForApproval` 状态
- **ARXML 导出**: 收集各阶段的 ARXML 片段，组装为完整的工程文件
- **多 Agent**: 为不同阶段配置专属 Agent（如 BSW 专家、诊断专家）
- **持久化**: 集成 LangGraph 的 checkpointer 实现工作流断点续传

## License

MIT
