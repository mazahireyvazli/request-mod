/** Runs `save` once typing pauses, or at once when flushed. */
export class Autosave {
  #timer: ReturnType<typeof setTimeout> | undefined;
  #save: () => void;
  #delay: number;

  constructor(save: () => void, delay = 500) {
    this.#save = save;
    this.#delay = delay;
  }

  schedule() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.flush(), this.#delay);
  }

  flush() {
    if (this.#timer === undefined) return;
    this.cancel();
    this.#save();
  }

  cancel() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }
}
