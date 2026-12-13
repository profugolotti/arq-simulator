/** Emettitore di eventi tipizzato, senza dipendenze dal DOM. */
export class EventBus<E extends { type: string }> {
  private listeners = new Set<(event: E) => void>();

  subscribe(listener: (event: E) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: E): void {
    for (const l of this.listeners) l(event);
  }
}
