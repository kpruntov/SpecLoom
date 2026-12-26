import {
  evaluate_tool_call,
  type firewall_decision,
  type firewall_policy,
  type tool_call_request,
} from './policy_engine.js';
import { type audit_entry, type session_store, type session_usage } from './session_store.js';

export type provider_executor = (request: tool_call_request) => unknown;

export interface tool_call_result {
  decision: firewall_decision;
  provider_response?: unknown;
}

export interface firewall_gateway {
  handle_tool_request: (request: tool_call_request) => tool_call_result;
  get_session_audit: (session_id: string) => audit_entry[];
  get_session_summary: (session_id: string) => session_usage;
}

/**
 * Builds the external gateway facade guarding an injected LLM provider callback.
 */
export function create_firewall_gateway(
  policy: firewall_policy,
  store: session_store,
  forward_to_provider: provider_executor,
): firewall_gateway {
  return {
    handle_tool_request(request: tool_call_request): tool_call_result {
      const decision = evaluate_tool_call(request, policy, store);
      if (!decision.allowed) {
        return { decision };
      }
      const provider_response = forward_to_provider(request);
      return { decision, provider_response };
    },
    get_session_audit(session_id: string): audit_entry[] {
      return store.get_session_usage(session_id).audit_log;
    },
    get_session_summary(session_id: string): session_usage {
      return store.get_session_usage(session_id);
    },
  };
}
