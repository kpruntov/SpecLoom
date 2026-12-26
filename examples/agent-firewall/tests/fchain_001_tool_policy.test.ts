import { describe, expect, it, vi } from 'vitest';
import { create_firewall_gateway } from '../src/gateway.js';
import { type firewall_policy } from '../src/policy_engine.js';
import { create_session_store } from '../src/session_store.js';

const base_policy: firewall_policy = {
  denied_tools: ['delete_database', 'raw_shell'],
  blocked_arg_patterns: [/rm\s+-rf/i, /curl\s+.*\|\s*sh/i],
  max_tokens_per_session: 5000,
  max_cost_usd_per_session: 2.0,
};

describe('fchain_001: Evaluate tool policy and block unsafe calls', () => {
  it('forwards allowed tool calls within budget to the provider', () => {
    const store = create_session_store();
    const provider = vi.fn(() => ({ ok: true, output: 'README content' }));
    const gateway = create_firewall_gateway(base_policy, store, provider);

    const result = gateway.handle_tool_request({
      session_id: 'sess_1',
      tool_name: 'read_file',
      args: { path: 'README.md' },
      estimated_tokens: 200,
      estimated_cost_usd: 0.05,
    });

    expect(result.decision.allowed).toBe(true);
    expect(result.decision.code).toBe('allowed');
    expect(result.provider_response).toEqual({ ok: true, output: 'README content' });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('blocks denylisted tool names without calling the provider', () => {
    const store = create_session_store();
    const provider = vi.fn(() => ({ ok: true }));
    const gateway = create_firewall_gateway(base_policy, store, provider);

    const result = gateway.handle_tool_request({
      session_id: 'sess_2',
      tool_name: 'raw_shell',
      args: { cmd: 'ls' },
      estimated_tokens: 50,
      estimated_cost_usd: 0.01,
    });

    expect(result.decision.allowed).toBe(false);
    expect(result.decision.code).toBe('tool_denied');
    expect(provider).not.toHaveBeenCalled();
  });

  it('blocks dangerous argument patterns and explains why', () => {
    const store = create_session_store();
    const provider = vi.fn(() => ({ ok: true }));
    const gateway = create_firewall_gateway(base_policy, store, provider);

    const result = gateway.handle_tool_request({
      session_id: 'sess_3',
      tool_name: 'run_script',
      args: { cmd: 'rm -rf /var/data' },
      estimated_tokens: 100,
      estimated_cost_usd: 0.02,
    });

    expect(result.decision.allowed).toBe(false);
    expect(result.decision.code).toBe('unsafe_argument');
    expect(result.decision.reason).toContain('blocked pattern');
    expect(provider).not.toHaveBeenCalled();
  });

  it('records every allow and block decision in the session audit log', () => {
    const store = create_session_store();
    const gateway = create_firewall_gateway(base_policy, store, () => ({ ok: true }));

    gateway.handle_tool_request({
      session_id: 'sess_4',
      tool_name: 'read_file',
      args: { path: 'src/index.ts' },
      estimated_tokens: 120,
      estimated_cost_usd: 0.03,
    });
    gateway.handle_tool_request({
      session_id: 'sess_4',
      tool_name: 'delete_database',
      args: { db: 'prod' },
      estimated_tokens: 10,
      estimated_cost_usd: 0.01,
    });

    const audit = gateway.get_session_audit('sess_4');
    expect(audit).toHaveLength(2);
    expect(audit[0]?.code).toBe('allowed');
    expect(audit[1]?.code).toBe('tool_denied');
  });
});
