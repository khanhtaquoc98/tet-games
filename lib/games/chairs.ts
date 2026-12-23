/** Host: how long someone who reloaded or lost the page keeps the chair and the points. */
const KEEP = 25000;

export class Chairs {
  private timers = new Map<string, ReturnType<typeof setTimeout>>();

  keep(id: string, giveUp: () => void) {
    this.back(id);
    this.timers.set(id, setTimeout(() => { this.timers.delete(id); giveUp(); }, KEEP));
  }

  back(id: string) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }

  clear() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
  }
}
