/**
 * The cards of a message that still wait for a decision. Only an assistant message owns cards: a message of any
 * other role, or none, has none. `hitlInterrupts` wins over the single `hitlInterrupt`.
 */
export const getPendingInterrupts = message => {
  if (message?.role !== 'assistant') return [];
  const interrupts = Array.isArray(message.hitlInterrupts)
    ? message.hitlInterrupts
    : message.hitlInterrupt
      ? [message.hitlInterrupt]
      : [];
  return interrupts.filter(interrupt => !interrupt?.decided);
};
