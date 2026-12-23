import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, retrieveChunks } = vi.hoisted(() => ({ invoke: vi.fn(), retrieveChunks: vi.fn() }));
vi.mock('../services/openai', () => ({ getChatModel: () => ({ invoke }) }));
vi.mock('../services/pinecone', () => ({ retrieveChunks }));
vi.mock('../services/tavily', () => ({ searchWeb: vi.fn() }));

import { unsolicitedPrompt } from '../rag/nodes';
import { runWorkflow } from '../rag/workflow';

const vpn = { id: 'v', source: 'VPN setup.md', score: 0.9, text: 'Sign in with company SSO and approve your own Duo prompt.' };
const mfa = { id: 'm', source: 'MFA and security.md', score: 0.8, text: 'Multi-factor authentication (MFA) is mandatory. Approve only prompts you initiate. Report unknown prompts immediately.' };

describe('unsolicited sign-in prompts', () => {
  beforeEach(() => { invoke.mockReset(); retrieveChunks.mockReset(); });

  it.each([
    'What do I do with an unexpected Duo prompt?',
    "I got a Duo push I didn't request. Should I approve it?",
    'I got an MFA request but I was not trying to log in',
    'Someone sent me a verification code I never requested',
    'Suspicious sign-in notification on my phone',
  ])('detects: %s', q => expect(unsolicitedPrompt(q)).toBe(true));

  it.each([
    'How do I connect to the VPN?',
    'Is MFA mandatory for all employees?',
    'How do I approve the Duo prompt when I sign in to the VPN?',
    'I did not receive my Duo prompt',
    'My password reset code is not working',
    'I requested a verification code but it expired',
  ])('leaves ordinary questions alone: %s', q => expect(unsolicitedPrompt(q)).toBe(false));

  it('says not to approve and cites the MFA guide, not the VPN guide, without a model', async () => {
    retrieveChunks.mockResolvedValue([vpn, mfa]);
    const result = await runWorkflow('What do I do with an unexpected Duo prompt?');
    expect(result.answer).toMatch(/do not approve/i);
    expect(result.answer).toMatch(/report this one to IT/i);
    expect(result.documents.map(d => d.source)).toEqual(['MFA and security.md']);
    expect(result.intent).toBe('it_support');
    expect(invoke).not.toHaveBeenCalled();
  });

  it.each([['no matching guide', async () => [vpn]], ['a search outage', async () => { throw Error('down'); }]])(
    'stays safe and offers IT with %s', async (_name, search) => {
      retrieveChunks.mockImplementation(search as any);
      const result = await runWorkflow('What do I do with an unexpected Duo prompt?');
      expect(result.answer).toMatch(/do not approve/i);
      expect(result.answer).not.toContain('[1]');
      expect(result.documents).toEqual([]);
      expect(result.needsEscalation).toBe(true);
    });
});
