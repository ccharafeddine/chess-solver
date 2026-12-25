/**
 * Holds the engine's reply in Play mode for a short moment before it is played,
 * so the player can see it. A newer reply, or cancel(), drops a move that is
 * still waiting, so a move chosen for an earlier position is never played
 * after Undo, a jump through the move list, or a new setup.
 */
export class DelayedMove {
  private timer: ReturnType<typeof setTimeout> | null = null;

  schedule(play: () => void, delayMs: number): void {
    this.cancel();
    this.timer = setTimeout(() => {
      this.timer = null;
      play();
    }, delayMs);
  }

  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  get pending(): boolean {
    return this.timer !== null;
  }
}
