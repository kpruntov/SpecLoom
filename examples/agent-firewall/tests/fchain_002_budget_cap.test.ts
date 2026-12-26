import { describe, expect, it, vi } from 'vitest';
import { create_firewall_gateway } from '../src/gateway.js';
import { type firewall_policy } from '../src/policy_engine.js';
import { create_session_store } from '../src/session_store.js';

const strict_budget_policy: firewall_policy = {
  denied_tools: ['raw_shell'],
  blocked_arg_patterns: [/rm\s+-rf/i],
  max_tokens_per_session: 1000,
  max_cost_usd_per_session: 0.5,
};

describe('fchain_002: Enforce per-session budget cap and audit spend', () => {
  it('accumulates token and USD spend across allowed calls', () => {
    const store = create_session_store();
    const gateway = create_firewall_gateway(strict_budget_policy, store, () => ({ ok: true }));

    gateway.handle_tool_request({
      session_id: 'sess_a',
      tool_name: 'search_docs',
      args: { q: 'auth' },
      estimated_tokens: 300,
      estimated_cost_usd: 0.15,
    });
    gateway.handle_tool_request({
      session_id: 'sess_a',
      tool_name: 'read_file',
      args: { path: 'src/auth.ts' },
      estimated_tokens: 400,
      estimated_cost_usd: 0.2,
    });

    const summary = gateway.get_session_summary('sess_a');
    expect(summary.total_tokens).toBe(700);
    expect(summary.total_cost_usd).toBe(0.35);
    expect(summary.audit_log).toHaveLength(2);
  });

  it('rejects over-budget calls without charging session spend', () => {
    const store = create_session_store();
    const provider = vi.fn(() => ({ ok: true }));
    const gateway = create_firewall_gateway(strict_budget_policy, store, provider);

    gateway.handle_tool_request({
      session_id: 'sess_b',
      tool_name: 'search_docs',
      args: { q: 'billing' },
      estimated_tokens: 700,
      estimated_cost_usd: 0.4,
    });

    const rejected = gateway.handle_tool_request({
      session_id: 'sess_b',
      tool_name: 'read_file',
      args: { path: 'src/billing.ts' },
      estimated_tokens: 400,
      estimated_cost_usd: 0.2,
    });

    expect(rejected.decision.allowed).toBe(false);
    expect(rejected.decision.code).toBe('budget_exceeded');
    expect(provider).toHaveBeenCalledTimes(1);

    const summary = gateway.get_session_summary('sess_b');
    expect(summary.total_tokens).toBe(700);
    expect(summary.total_cost_usd).toBe(0.4);
    expect(summary.audit_log).toHaveLength(2);
    expect(summary.audit_log[1]?.code).toBe('budget_exceeded');
  });

  it('isolates token and cost budgets across distinct sessions', () => {
    const store = create_session_store();
    const gateway = create_firewall_gateway(strict_budget_policy, store, () => ({ ok: true }));

    const first = gateway.handle_tool_request({
      session_id: 'sess_one',
      tool_name: 'search_docs',
      args: { q: 'one' },
      estimated_tokens: 900,
      estimated_cost_usd: 0.45,
    });
    const second = gateway.handle_tool_request({
      session_id: 'sess_two',
      tool_name: 'search_docs',
      args: { q: 'two' },
      estimated_tokens: 900,
      estimated_cost_usd: 0.45,
    });

    expect(first.decision.allowed).toBe(true);
    expect(second.decision.allowed).toBe(true);
    expect(gateway.get_session_summary('sess_one').total_tokens).toBe(900);
    expect(gateway.get_session_summary('sess_two').total_tokens).toBe(900);
  });
});
