import { type audit_entry, type session_store } from './session_store.js';

export interface tool_call_request {
  session_id: string;
  tool_name: string;
  args: Record<string, unknown>;
  estimated_tokens: number;
  estimated_cost_usd: number;
}

export interface firewall_policy {
  denied_tools: string[];
  blocked_arg_patterns: RegExp[];
  max_tokens_per_session: number;
  max_cost_usd_per_session: number;
}

export interface firewall_decision {
  allowed: boolean;
  code: audit_entry['code'];
  reason: string;
}

const default_blocked_patterns = [/rm\s+-rf/i, /curl\s+.*\|\s*sh/i, /drop\s+table/i];

/**
 * Evaluates a tool call against denylists, blocked argument patterns, and session budget caps.
 */
export function evaluate_tool_call(
  request: tool_call_request,
  policy: firewall_policy,
  store: session_store,
): firewall_decision {
  const usage = store.get_session_usage(request.session_id);
  const denied_set = new Set(policy.denied_tools.map((t) => t.toLowerCase()));
  const patterns =
    policy.blocked_arg_patterns.length > 0 ? policy.blocked_arg_patterns : default_blocked_patterns;

  let decision: firewall_decision = {
    allowed: true,
    code: 'allowed',
    reason: 'Call passed policy and budget checks.',
  };

  if (denied_set.has(request.tool_name.toLowerCase())) {
    decision = {
      allowed: false,
      code: 'tool_denied',
      reason: `Tool "${request.tool_name}" is on the denylist.`,
    };
  } else {
    const serialized_args = JSON.stringify(request.args);
    const matched = patterns.find((pattern) => pattern.test(serialized_args));
    if (matched) {
      decision = {
        allowed: false,
        code: 'unsafe_argument',
        reason: `Arguments matched blocked pattern ${matched.source}.`,
      };
    } else if (
      usage.total_tokens + request.estimated_tokens > policy.max_tokens_per_session ||
      usage.total_cost_usd + request.estimated_cost_usd > policy.max_cost_usd_per_session
    ) {
      decision = {
        allowed: false,
        code: 'budget_exceeded',
        reason: `Session "${request.session_id}" would exceed its configured budget cap.`,
      };
    }
  }

  store.record_decision({
    session_id: request.session_id,
    tool_name: request.tool_name,
    allowed: decision.allowed,
    code: decision.code,
    reason: decision.reason,
    estimated_tokens: request.estimated_tokens,
    estimated_cost_usd: request.estimated_cost_usd,
  });

  return decision;
}
