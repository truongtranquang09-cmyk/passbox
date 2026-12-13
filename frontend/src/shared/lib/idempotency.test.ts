import { describe, expect, it } from 'vitest';
import { getIntentKey, releaseKey } from './idempotency';

describe('Idempotency-Key theo ý định', () => {
  it('cùng ý định (bấm đúp, thử lại) dùng cùng khóa', () => {
    const a = getIntentKey('order:OFR-1');
    expect(getIntentKey('order:OFR-1')).toBe(a);
  });
  it('ý định khác dùng khóa khác, và sau khi release thì sinh khóa mới', () => {
    const a = getIntentKey('pay:ORD-1');
    expect(getIntentKey('pay:ORD-2')).not.toBe(a);
    releaseKey('pay:ORD-1');
    expect(getIntentKey('pay:ORD-1')).not.toBe(a);
  });
  it('khóa là UUID', () => {
    expect(getIntentKey('x')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
