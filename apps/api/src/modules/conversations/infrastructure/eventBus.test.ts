import { describe, expect, it } from 'vitest';
import { createEventBus } from './eventBus.js';

const event = { tenantId: 't1', type: 'message.created', data: { conversationId: 'c1', messageId: 'm1' } } as const;

describe('bus de eventos del panel', () => {
  it('los ids suben de uno en uno aunque la hora no cambie', () => {
    const bus = createEventBus(() => 1_000);
    bus.publish(event);
    bus.publish(event);
    expect(bus.since('t1', 0).map((item) => item.id)).toEqual([1_000, 1_001]);
  });

  it('tras un reinicio los ids nuevos no quedan por debajo del último que vio el panel', () => {
    const before = createEventBus(() => 5_000);
    before.publish(event);
    const lastSeen = before.since('t1', 0)[0]?.id ?? 0;
    const after = createEventBus(() => 9_000);
    after.publish(event);
    expect(after.since('t1', lastSeen).map((item) => item.id)).toEqual([9_000]);
  });
});
