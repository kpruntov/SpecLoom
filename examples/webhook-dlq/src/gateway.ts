import {
  process_delivery,
  replay_job,
  type delivery_result,
  type http_deliver_fn,
  type submit_event_input,
  type webhook_config,
} from './orchestrator.js';
import { type delivery_store, type webhook_job } from './store.js';

export interface webhook_gateway {
  submit_event: (input: submit_event_input) => delivery_result;
  replay_dead_letter: (job_id: string) => webhook_job;
  list_dead_letters: () => webhook_job[];
}

/**
 * Builds the external webhook gateway facade with an injected delivery callback.
 */
export function create_webhook_gateway(
  config: webhook_config,
  store: delivery_store,
  deliver_http_payload: http_deliver_fn,
): webhook_gateway {
  let seq = 0;

  return {
    submit_event(input: submit_event_input): delivery_result {
      seq += 1;
      const existing = store.find_by_idempotency_key(input.idempotency_key);
      const job_id = existing ? existing.job_id : `wh_job_${String(seq).padStart(3, '0')}`;
      return process_delivery(input, config, store, deliver_http_payload, job_id);
    },
    replay_dead_letter(job_id: string): webhook_job {
      return replay_job(job_id, config, store, deliver_http_payload);
    },
    list_dead_letters(): webhook_job[] {
      return store.list_dead_letters();
    },
  };
}
