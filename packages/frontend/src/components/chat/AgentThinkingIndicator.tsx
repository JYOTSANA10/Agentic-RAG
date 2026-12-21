export default function AgentThinkingIndicator({ stage }: { stage: string }) {
  return <p role="status" className="text-sm text-cyan-200 py-4 animate-pulse">{stage}…</p>;
}
