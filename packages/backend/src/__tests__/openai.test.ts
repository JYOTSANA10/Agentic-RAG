import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('groq-sdk', () => ({
  default: class { chat = { completions: { create } }; },
}));

import { getChatModel } from '../services/openai';
import { current, Run } from '../services/runtime';

const reply = (content: string) => ({
  choices: [{ message: { content } }],
  usage: { prompt_tokens: 10, completion_tokens: 5 },
});

describe('getChatModel', () => {
  beforeEach(() => { create.mockReset(); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it('gives short GPT-OSS checks low effort and room for hidden reasoning', async () => {
    vi.stubEnv('GROQ_MODEL', 'openai/gpt-oss-20b');
    create.mockResolvedValue(reply('YES'));
    await getChatModel(0, 128).invoke('question');
    expect(create.mock.calls[0][0]).toMatchObject({ max_tokens: 640, reasoning_effort: 'low' });
  });

  it('keeps default effort for GPT-OSS answers', async () => {
    vi.stubEnv('GROQ_MODEL', 'openai/gpt-oss-120b');
    create.mockResolvedValue(reply('Answer [1]'));
    await getChatModel(0.2).invoke('question');
    expect(create.mock.calls[0][0].max_tokens).toBe(1312);
    expect(create.mock.calls[0][0]).not.toHaveProperty('reasoning_effort');
  });

  it('leaves Qwen requests unchanged', async () => {
    vi.stubEnv('GROQ_MODEL', 'qwen/qwen3.8-27b');
    create.mockResolvedValue(reply('YES'));
    await getChatModel(0, 128).invoke('question');
    expect(create.mock.calls[0][0].max_tokens).toBe(128);
    expect(create.mock.calls[0][0]).not.toHaveProperty('reasoning_effort');
  });

  it('records an empty reply separately from an unavailable model', async () => {
    const run = new Run();
    create.mockResolvedValueOnce(reply(''));
    await expect(current.run(run, () => getChatModel().invoke('question'))).rejects.toThrow();
    expect(run.reason).toBe('model_empty');
    create.mockRejectedValueOnce(new Error('Connection error.'));
    await expect(current.run(run, () => getChatModel().invoke('question'))).rejects.toThrow();
    expect(run.reason).toBe('model_unavailable');
  });
});
