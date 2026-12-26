import { createHmac } from 'node:crypto';
import { type delivery_store, type webhook_job } from './store.js';

export interface outgoing_webhook_request {
  target_url: string;
  event_type: string;
  payload_json: string;
  signature: string;
  idempotency_key: string;
  attempt: number;
}

export interface delivery_outcome {
  ok: boolean;
  error?: string;
}

export type http_deliver_fn = (request: outgoing_webhook_request) => delivery_outcome;

export interface webhook_config {
  signing_secret: string;
  max_attempts: number;
  base_delay_ms: number;
}

export interface submit_event_input {
  idempotency_key: string;
  event_type: string;
  target_url: string;
  payload: Record<string, unknown>;
}

export interface delivery_result {
  job: webhook_job;
  duplicate: boolean;
}

/**
 * Signs a serialized webhook payload using HMAC-SHA256.
 */
export function sign_payload(payload_json: string, signing_secret: string): string {
  return `sha256=${createHmac('sha256', signing_secret).update(payload_json).digest('hex')}`;
}

function attempt_delivery(
  job: webhook_job,
  config: webhook_config,
  store: delivery_store,
  deliver: http_deliver_fn,
): webhook_job {
  let current: webhook_job = { ...job, retry_delays_ms: [...job.retry_delays_ms] };
  for (let i = 0; i < config.max_attempts; i += 1) {
    current.attempts += 1;
    const outcome = deliver({
      target_url: current.target_url,
      event_type: current.event_type,
      payload_json: current.payload_json,
      signature: current.signature,
      idempotency_key: current.idempotency_key,
      attempt: current.attempts,
    });
    if (outcome.ok) {
      current.status = 'delivered';
      delete current.last_error;
      return store.save_job(current);
    }
    current.last_error = outcome.error ?? 'delivery_failed';
    if (i < config.max_attempts - 1) {
      current.retry_delays_ms.push(config.base_delay_ms * 2 ** i);
    }
  }
  current.status = 'dead_letter';
  return store.save_job(current);
}

/**
 * Signs, deduplicates by idempotency key, retries with exponential backoff, and persists webhook jobs.
 */
export function process_delivery(
  input: submit_event_input,
  config: webhook_config,
  store: delivery_store,
  deliver: http_deliver_fn,
  next_job_id: string,
): delivery_result {
  const existing = store.find_by_idempotency_key(input.idempotency_key);
  if (existing) {
    return { job: existing, duplicate: true };
  }
  const payload_json = JSON.stringify(input.payload);
  const initial_job: webhook_job = {
    job_id: next_job_id,
    idempotency_key: input.idempotency_key,
    event_type: input.event_type,
    target_url: input.target_url,
    payload_json,
    signature: sign_payload(payload_json, config.signing_secret),
    status: 'pending',
    attempts: 0,
    retry_delays_ms: [],
  };
  store.save_job(initial_job);
  return {
    job: attempt_delivery(initial_job, config, store, deliver),
    duplicate: false,
  };
}

/**
 * Replays a dead-letter webhook job while keeping delivered jobs strictly terminal.
 */
export function replay_job(
  job_id: string,
  config: webhook_config,
  store: delivery_store,
  deliver: http_deliver_fn,
): webhook_job {
  const existing = store.find_by_id(job_id);
  if (!existing) {
    throw new Error(`Webhook job not found: "${job_id}"`);
  }
  if (existing.status === 'delivered') {
    throw new Error(`Cannot replay delivered webhook job: "${job_id}"`);
  }
  return attempt_delivery(existing, config, store, deliver);
}
