export interface Toast {
  id: number;
  message: string;
  kind: "info" | "error";
  action?: { label: string; run: () => void };
}

let nextId = 0;

class Toasts {
  items = $state<Toast[]>([]);

  show(message: string, options: { kind?: Toast["kind"]; action?: Toast["action"] } = {}) {
    const id = nextId++;
    this.items = [...this.items, { id, message, kind: options.kind ?? "info", action: options.action }].slice(-3);
    setTimeout(() => this.dismiss(id), options.action || options.kind === "error" ? 8000 : 4000);
  }

  error(message: string) {
    this.show(message, { kind: "error" });
  }

  dismiss(id: number) {
    this.items = this.items.filter((t) => t.id !== id);
  }
}

export const toasts = new Toasts();
