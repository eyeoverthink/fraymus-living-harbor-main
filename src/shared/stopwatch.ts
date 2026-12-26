/** Elapsed recording time that excludes paused stretches. */
export class Stopwatch {
  private startedAt: number | null = null;
  private accumulated = 0;
  private readonly now: () => number;

  constructor(now: () => number = () => performance.now()) {
    this.now = now;
  }

  get running(): boolean {
    return this.startedAt !== null;
  }

  start(): void {
    if (this.startedAt === null) this.startedAt = this.now();
  }

  pause(): void {
    if (this.startedAt === null) return;
    this.accumulated += this.now() - this.startedAt;
    this.startedAt = null;
  }

  reset(): void {
    this.startedAt = null;
    this.accumulated = 0;
  }

  elapsedMs(): number {
    const live = this.startedAt === null ? 0 : this.now() - this.startedAt;
    return this.accumulated + live;
  }
}
