export interface audit_entry {
  session_id: string;
  tool_name: string;
  allowed: boolean;
  code: 'allowed' | 'tool_denied' | 'unsafe_argument' | 'budget_exceeded';
  reason: string;
  estimated_tokens: number;
  estimated_cost_usd: number;
}

export interface session_usage {
  total_tokens: number;
  total_cost_usd: number;
  audit_log: audit_entry[];
}

export interface session_store {
  get_session_usage: (session_id: string) => session_usage;
  record_decision: (entry: audit_entry) => audit_entry;
}

/**
 * Creates an in-memory session spend and audit store keyed by session_id.
 */
export function create_session_store(): session_store {
  const sessions = new Map<string, session_usage>();

  function get_or_init(session_id: string): session_usage {
    let usage = sessions.get(session_id);
    if (!usage) {
      usage = { total_tokens: 0, total_cost_usd: 0, audit_log: [] };
      sessions.set(session_id, usage);
    }
    return usage;
  }

  return {
    get_session_usage(session_id: string): session_usage {
      const usage = get_or_init(session_id);
      return {
        total_tokens: usage.total_tokens,
        total_cost_usd: usage.total_cost_usd,
        audit_log: [...usage.audit_log],
      };
    },
    record_decision(entry: audit_entry): audit_entry {
      const usage = get_or_init(entry.session_id);
      usage.audit_log.push(entry);
      if (entry.allowed) {
        usage.total_tokens += entry.estimated_tokens;
        usage.total_cost_usd = Number((usage.total_cost_usd + entry.estimated_cost_usd).toFixed(6));
      }
      return entry;
    },
  };
}
