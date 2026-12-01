import { describe, expect, it } from 'vitest';

import { getPendingInterrupts } from '../hitlInterrupts.helpers';

const open = { id: 'a' };
const decided = { id: 'b', decided: true };

describe('getPendingInterrupts', () => {
  it('lists the cards of an assistant message that have no decision', () => {
    expect(getPendingInterrupts({ role: 'assistant', hitlInterrupts: [open, decided] })).toEqual([open]);
  });

  it('reads the single card when there is no list, and prefers the list when both are set', () => {
    expect(getPendingInterrupts({ role: 'assistant', hitlInterrupt: open })).toEqual([open]);
    expect(
      getPendingInterrupts({ role: 'assistant', hitlInterrupt: decided, hitlInterrupts: [open] }),
    ).toEqual([open]);
  });

  it('is empty for a message of another role, a missing message and a message without cards', () => {
    expect(getPendingInterrupts({ role: 'user', hitlInterrupt: open })).toEqual([]);
    expect(getPendingInterrupts({ hitlInterrupts: [open] })).toEqual([]);
    expect(getPendingInterrupts(undefined)).toEqual([]);
    expect(getPendingInterrupts(null)).toEqual([]);
    expect(getPendingInterrupts({ role: 'assistant' })).toEqual([]);
    expect(getPendingInterrupts({ role: 'assistant', hitlInterrupts: [] })).toEqual([]);
  });

  it('is empty when every card is decided', () => {
    expect(getPendingInterrupts({ role: 'assistant', hitlInterrupts: [decided] })).toEqual([]);
  });

  it('counts an empty card entry as pending, as the chat does', () => {
    expect(getPendingInterrupts({ role: 'assistant', hitlInterrupts: [null] })).toEqual([null]);
  });
});
