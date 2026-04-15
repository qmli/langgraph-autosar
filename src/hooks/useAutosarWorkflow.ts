import { useReducer, useCallback, useRef } from "react";
import {
  streamAutosarWorkflow,
  streamAutosarWorkflowMock,
} from "../graph/autosarGraph";
import {
  PHASE_META,
  PHASE_SEQUENCE,
  createInitialWorkflowState,
} from "../machines/autosarWorkflow";
import type {
  AutosarPhase,
  PhaseStatus,
  WorkflowState,
  LogEntry,
} from "../types/autosar";

// ============================================================
// Reducer
// ============================================================

type Action =
  | { type: "START"; requirements: string }
  | { type: "PHASE_START"; phase: AutosarPhase }
  | { type: "PHASE_COMPLETE"; phase: AutosarPhase; output: string }
  | { type: "DONE" }
  | { type: "ERROR"; error: string }
  | { type: "RESET" };

function addLog(
  logs: LogEntry[],
  phase: AutosarPhase,
  level: LogEntry["level"],
  message: string
): LogEntry[] {
  return [...logs, { timestamp: Date.now(), phase, level, message }];
}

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

function reducer(state: WorkflowState, action: Action): WorkflowState {
  switch (action.type) {
    case "START": {
      const initial = createInitialWorkflowState();
      const firstPhase = PHASE_SEQUENCE[0];
      return {
        ...initial,
        requirements: action.requirements,
        isRunning: true,
        currentPhase: firstPhase,
        phases: updatePhaseStatus(initial.phases, firstPhase, "running"),
        logs: addLog(
          initial.logs,
          firstPhase,
          "info",
          `开始 ${PHASE_META[firstPhase].label}…`
        ),
      };
    }
    case "PHASE_START":
      return {
        ...state,
        currentPhase: action.phase,
        phases: updatePhaseStatus(state.phases, action.phase, "running"),
        logs: addLog(
          state.logs,
          action.phase,
          "info",
          `开始 ${PHASE_META[action.phase].label}…`
        ),
      };
    case "PHASE_COMPLETE":
      return {
        ...state,
        phases: updatePhaseOutput(
          state.phases,
          action.phase,
          "success",
          action.output
        ),
        logs: addLog(
          state.logs,
          action.phase,
          "info",
          `${PHASE_META[action.phase].label} 完成`
        ),
      };
    case "DONE":
      return { ...state, isRunning: false, currentPhase: null };
    case "ERROR":
      return {
        ...state,
        isRunning: false,
        error: action.error,
        logs: state.currentPhase
          ? addLog(state.logs, state.currentPhase, "error", action.error)
          : state.logs,
        phases: state.currentPhase
          ? updatePhaseStatus(state.phases, state.currentPhase, "error")
          : state.phases,
      };
    case "RESET":
      return createInitialWorkflowState();
    default:
      return state;
  }
}

// ============================================================
// Hook
// ============================================================

function isLLMConfigured(): boolean {
  const provider = import.meta.env.VITE_LLM_PROVIDER || "openai";
  if (provider === "ollama") return true;
  if (provider === "deepseek") return !!import.meta.env.VITE_DEEPSEEK_API_KEY;
  return !!import.meta.env.VITE_OPENAI_API_KEY;
}

const streamFn = isLLMConfigured() ? streamAutosarWorkflow : streamAutosarWorkflowMock;

export function useAutosarWorkflow() {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialWorkflowState);
  const abortRef = useRef(false);

  const start = useCallback((requirements: string) => {
    abortRef.current = false;
    dispatch({ type: "START", requirements });

    (async () => {
      try {
        let completedCount = 0;
        for await (const { phase, output } of streamFn(requirements)) {
          if (abortRef.current) break;
          dispatch({ type: "PHASE_COMPLETE", phase, output });
          completedCount++;
          // 标记下一阶段为 running
          if (completedCount < PHASE_SEQUENCE.length) {
            dispatch({
              type: "PHASE_START",
              phase: PHASE_SEQUENCE[completedCount],
            });
          }
        }
        if (!abortRef.current) {
          dispatch({ type: "DONE" });
        }
      } catch (err) {
        if (!abortRef.current) {
          dispatch({ type: "ERROR", error: String(err) });
        }
      }
    })();
  }, []);

  const reset = useCallback(() => {
    abortRef.current = true;
    dispatch({ type: "RESET" });
  }, []);

  return { state, start, reset };
}
