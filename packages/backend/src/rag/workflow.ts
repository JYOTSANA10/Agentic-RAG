import { current } from '../services/runtime';
import { StateGraph, END } from '@langchain/langgraph';
import { createInitialState, type AgentState } from './state';
import {
  intentClassifierNode,
  promptSafetyNode,
  unsolicitedPrompt,
  directResponseNode,
  routerNode,
  retrieverNode,
  graderNode,
  rewriterNode,
  webSearchNode,
  webGraderNode,
  generatorNode,
  escalationNode,
  fallbackNode,
} from './nodes';

// ── Routing functions ─────────────────────────────────────────────────────────

/** After intent classification: direct response or retrieval path */
export function afterIntent(state: AgentState): string {
  if (unsolicitedPrompt(state.question)) return 'prompt_safety';
  const { intent } = state;
  if (intent === 'greeting' || intent === 'general_conversation' || intent === 'unknown') {
    return 'direct_response';
  }
  if (intent === 'external_information') {
    return state.allowWebFallback ? 'web_search' : 'fallback';
  }
  // it_support, company_policy, technical_troubleshooting → router → retrieve
  return 'router';
}

/** After grading internal docs */
export function afterGrade(state: AgentState): string {
  if (current.getStore()?.reason) return 'fallback';
  if (state.grade === 'sufficient') return 'generate';
  if (state.retriesLeft > 0) return 'rewrite';
  if (state.retriesLeft <= 0 && (state.rewriteCount ?? 0) >= 2) return 'fallback';
  if (state.intent === 'company_policy') return 'fallback';
  if (state.allowWebFallback) return 'web_search';
  return 'fallback';
}

/** After grading web results */
export function afterWebGrade(state: AgentState): string {
  return state.grade === 'sufficient' ? 'generate' : 'fallback';
}

/** Offer a priority check when an IT answer lacks verified evidence. */
export function afterGenerate(state: AgentState): string {
  const hasNoEvidence = state.documents.length === 0 && state.webResults.length === 0;
  if (
    hasNoEvidence &&
    (state.intent === 'it_support' || state.intent === 'technical_troubleshooting')
  ) {
    return 'escalation_check';
  }
  return 'done';
}

// ── Build + compile the graph ─────────────────────────────────────────────────

function buildGraph() {
  const graph: any = new (StateGraph as any)({
    channels: {
      question:            { value: (_x: string,  y: string)  => y ?? _x, default: () => '' },
      intent:              { value: (_x: any,     y: any)     => y ?? _x, default: () => 'unknown' },
      rewrittenQuery:      { value: (_x: string,  y: string)  => y ?? _x, default: () => '' },
      documents:           { value: (_x: any,     y: any)     => y ?? [], default: () => [] },
      webResults:          { value: (_x: any,     y: any)     => y ?? [], default: () => [] },
      grade:               { value: (_x: any,     y: any)     => y ?? 'pending', default: () => 'pending' },
      sourceType:          { value: (_x: any,     y: any)     => y ?? 'none', default: () => 'none' },
      answer:              { value: (_x: string,  y: string)  => y ?? _x, default: () => '' },
      trace:               { value: (_x: any[],   y: any[])   => y ?? [], default: () => [] },
      retriesLeft:         { value: (_x: number,  y: number)  => y ?? _x, default: () => 1 },
      allowWebFallback:    { value: (_x: boolean, y: boolean) => y ?? _x, default: () => false },
      needsEscalation:     { value: (_x: boolean, y: boolean) => y ?? _x, default: () => false },
      escalationPriority:  { value: (_x: any,     y: any)     => y ?? _x, default: () => null },
      rewriteCount:        { value: (_x: number,  y: number)  => y ?? _x, default: () => 0 },
    },
  });

  // Register nodes
  graph.addNode('classify_intent', intentClassifierNode);
  graph.addNode('direct_response', directResponseNode);
  graph.addNode('prompt_safety', promptSafetyNode);
  graph.addNode('router', routerNode);
  graph.addNode('retrieve', retrieverNode);
  graph.addNode('grade_docs', graderNode);
  graph.addNode('rewrite', rewriterNode);
  graph.addNode('web_search', webSearchNode);
  graph.addNode('web_grade', webGraderNode);
  graph.addNode('generate', generatorNode);
  graph.addNode('escalation_check', escalationNode);
  graph.addNode('fallback', fallbackNode);

  // Entry point
  graph.setEntryPoint('classify_intent');

  // Intent → route decision
  graph.addConditionalEdges('classify_intent', afterIntent, {
    direct_response: 'direct_response',
    prompt_safety: 'prompt_safety',
    fallback: 'fallback',
    router: 'router',
    web_search: 'web_search',
  });

  // Direct response → END (no retrieval for greetings/chitchat)
  graph.addEdge('direct_response', END);
  graph.addEdge('prompt_safety', END);

  // Internal retrieval path
  graph.addEdge('router', 'retrieve');
  graph.addEdge('retrieve', 'grade_docs');
  graph.addConditionalEdges('grade_docs', afterGrade, {
    generate: 'generate',
    rewrite: 'rewrite',
    web_search: 'web_search',
    fallback: 'fallback',
  });
  graph.addEdge('rewrite', 'retrieve');

  // Web search path
  graph.addEdge('web_search', 'web_grade');
  graph.addConditionalEdges('web_grade', afterWebGrade, {
    generate: 'generate',
    fallback: 'fallback',
  });

  // Generator → optional escalation check, then done
  graph.addConditionalEdges('generate', afterGenerate, {
    escalation_check: 'escalation_check',
    done: 'done_node',
  });
  graph.addNode('done_node', async (state: AgentState) => state); // passthrough to END
  graph.addEdge('done_node', END);
  graph.addEdge('escalation_check', END);

  graph.addEdge('fallback', END);

  return graph.compile();
}

let compiled: ReturnType<typeof buildGraph>;
export async function runWorkflow(question: string, allowWebFallback = false): Promise<AgentState> {
  compiled ??= buildGraph();
  const result = await compiled.invoke(createInitialState(question, allowWebFallback), { signal: current.getStore()?.signal });
  return result as AgentState;
}
