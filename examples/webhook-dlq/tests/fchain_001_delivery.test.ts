import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { create_webhook_gateway } from '../src/gateway.js';
import { type webhook_config } from '../src/orchestrator.js';
import { create_delivery_store } from '../src/store.js';

const base_config: webhook_config = {
  signing_secret: 'whsec_test_secret',
  max_attempts: 3,
  base_delay_ms: 100,
};

describe('fchain_001: Sign outgoing webhook and deduplicate repeats', () => {
  it('signs outgoing payloads with deterministic HMAC-SHA256', () => {
    const store = create_delivery_store();
    const deliver = vi.fn(() => ({ ok: true }));
    const gateway = create_webhook_gateway(base_config, store, deliver);

    const payload = { invoice_id: 'inv_42', amount_usd: 99 };
    const result = gateway.submit_event({
      idempotency_key: 'idem_001',
      event_type: 'invoice.paid',
      target_url: 'https://partner.example/webhook',
      payload,
    });

    const expected_sig = `sha256=${createHmac('sha256', base_config.signing_secret)
      .update(JSON.stringify(payload))
      .digest('hex')}`;
    expect(result.job.signature).toBe(expected_sig);
    expect(deliver).toHaveBeenCalledWith(
      expect.objectContaining({ signature: expected_sig, event_type: 'invoice.paid' }),
    );
  });

  it('delivers new events once and records delivered status', () => {
    const store = create_delivery_store();
    const deliver = vi.fn(() => ({ ok: true }));
    const gateway = create_webhook_gateway(base_config, store, deliver);

    const result = gateway.submit_event({
      idempotency_key: 'idem_002',
      event_type: 'order.created',
      target_url: 'https://partner.example/webhook',
      payload: { order_id: 'ord_7' },
    });

    expect(result.duplicate).toBe(false);
    expect(result.job.status).toBe('delivered');
    expect(result.job.attempts).toBe(1);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it('suppresses duplicate sends for matching idempotency keys', () => {
    const store = create_delivery_store();
    const deliver = vi.fn(() => ({ ok: true }));
    const gateway = create_webhook_gateway(base_config, store, deliver);

    const first = gateway.submit_event({
      idempotency_key: 'idem_same',
      event_type: 'invoice.paid',
      target_url: 'https://partner.example/webhook',
      payload: { invoice_id: 'inv_10' },
    });
    const second = gateway.submit_event({
      idempotency_key: 'idem_same',
      event_type: 'invoice.paid',
      target_url: 'https://partner.example/webhook',
      payload: { invoice_id: 'inv_10' },
    });

    expect(first.duplicate).toBe(false);
    expect(second.duplicate).toBe(true);
    expect(second.job.job_id).toBe(first.job.job_id);
    expect(deliver).toHaveBeenCalledTimes(1);
  });
});
