import { describe, expect, it, vi } from 'vitest';
import { create_webhook_gateway } from '../src/gateway.js';
import { type webhook_config } from '../src/orchestrator.js';
import { create_delivery_store } from '../src/store.js';

const retry_config: webhook_config = {
  signing_secret: 'whsec_retry_secret',
  max_attempts: 3,
  base_delay_ms: 100,
};

describe('fchain_002: Retry failures with backoff and replay dead letters', () => {
  it('retries transient errors with exponential backoff until delivered', () => {
    const store = create_delivery_store();
    const deliver = vi
      .fn()
      .mockReturnValueOnce({ ok: false, error: 'timeout_1' })
      .mockReturnValueOnce({ ok: false, error: 'http_503' })
      .mockReturnValueOnce({ ok: true });
    const gateway = create_webhook_gateway(retry_config, store, deliver);

    const result = gateway.submit_event({
      idempotency_key: 'idem_flaky',
      event_type: 'subscription.renewed',
      target_url: 'https://partner.example/webhook',
      payload: { sub_id: 'sub_1' },
    });

    expect(result.job.status).toBe('delivered');
    expect(result.job.attempts).toBe(3);
    expect(result.job.retry_delays_ms).toEqual([100, 200]);
    expect(result.job.last_error).toBeUndefined();
  });

  it('moves exhausted jobs to dead_letter with the last error recorded', () => {
    const store = create_delivery_store();
    const deliver = vi.fn(() => ({ ok: false, error: 'http_500' }));
    const gateway = create_webhook_gateway(retry_config, store, deliver);

    const result = gateway.submit_event({
      idempotency_key: 'idem_down',
      event_type: 'invoice.failed',
      target_url: 'https://down.example/webhook',
      payload: { invoice_id: 'inv_99' },
    });

    expect(result.job.status).toBe('dead_letter');
    expect(result.job.attempts).toBe(3);
    expect(result.job.retry_delays_ms).toEqual([100, 200]);
    expect(result.job.last_error).toBe('http_500');
    expect(gateway.list_dead_letters()).toHaveLength(1);
  });

  it('replays dead_letter jobs successfully and clears them from the queue', () => {
    const store = create_delivery_store();
    const deliver = vi
      .fn()
      .mockReturnValueOnce({ ok: false, error: 'http_502' })
      .mockReturnValueOnce({ ok: false, error: 'http_502' })
      .mockReturnValueOnce({ ok: false, error: 'http_502' })
      .mockReturnValueOnce({ ok: true });
    const gateway = create_webhook_gateway(retry_config, store, deliver);

    const failed = gateway.submit_event({
      idempotency_key: 'idem_replay',
      event_type: 'order.shipped',
      target_url: 'https://partner.example/webhook',
      payload: { order_id: 'ord_55' },
    });
    expect(failed.job.status).toBe('dead_letter');

    const replayed = gateway.replay_dead_letter(failed.job.job_id);
    expect(replayed.status).toBe('delivered');
    expect(replayed.attempts).toBe(4);
    expect(replayed.idempotency_key).toBe('idem_replay');
    expect(gateway.list_dead_letters()).toHaveLength(0);
  });

  it('rejects replay attempts for jobs already in delivered status', () => {
    const store = create_delivery_store();
    const deliver = vi.fn(() => ({ ok: true }));
    const gateway = create_webhook_gateway(retry_config, store, deliver);

    const sent = gateway.submit_event({
      idempotency_key: 'idem_terminal',
      event_type: 'invoice.paid',
      target_url: 'https://partner.example/webhook',
      payload: { invoice_id: 'inv_1' },
    });

    expect(() => gateway.replay_dead_letter(sent.job.job_id)).toThrow(
      /Cannot replay delivered webhook job/,
    );
    expect(deliver).toHaveBeenCalledTimes(1);
  });
});
