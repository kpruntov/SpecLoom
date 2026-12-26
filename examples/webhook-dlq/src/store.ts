export type webhook_job_status = 'pending' | 'delivered' | 'dead_letter';

export interface webhook_job {
  job_id: string;
  idempotency_key: string;
  event_type: string;
  target_url: string;
  payload_json: string;
  signature: string;
  status: webhook_job_status;
  attempts: number;
  retry_delays_ms: number[];
  last_error?: string;
}

export interface delivery_store {
  find_by_idempotency_key: (key: string) => webhook_job | undefined;
  find_by_id: (job_id: string) => webhook_job | undefined;
  save_job: (job: webhook_job) => webhook_job;
  list_dead_letters: () => webhook_job[];
}

/**
 * Creates an in-memory webhook job store indexed by job_id and idempotency_key.
 */
export function create_delivery_store(): delivery_store {
  const by_id = new Map<string, webhook_job>();
  const by_key = new Map<string, string>();

  return {
    find_by_idempotency_key(key: string): webhook_job | undefined {
      const job_id = by_key.get(key);
      return job_id ? by_id.get(job_id) : undefined;
    },
    find_by_id(job_id: string): webhook_job | undefined {
      return by_id.get(job_id);
    },
    save_job(job: webhook_job): webhook_job {
      const copy: webhook_job = { ...job, retry_delays_ms: [...job.retry_delays_ms] };
      by_id.set(copy.job_id, copy);
      by_key.set(copy.idempotency_key, copy.job_id);
      return copy;
    },
    list_dead_letters(): webhook_job[] {
      return [...by_id.values()].filter((job) => job.status === 'dead_letter');
    },
  };
}
