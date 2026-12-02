export type ToastTone = 'neutral' | 'success' | 'warning';

export interface ToastItem {
	id: number;
	title: string;
	description?: string;
	tone: ToastTone;
}

let nextId = 1;
let items = $state<ToastItem[]>([]);

export function getToasts(): ToastItem[] {
	return items;
}

export function dismissToast(id: number): void {
	items = items.filter((t) => t.id !== id);
}

export function showToast(options: {
	title: string;
	description?: string;
	tone?: ToastTone;
	durationMs?: number;
}): number {
	const id = nextId++;
	const toast: ToastItem = {
		id,
		title: options.title,
		description: options.description,
		tone: options.tone ?? 'neutral'
	};

	items = [...items.slice(-2), toast];

	const duration = options.durationMs ?? 4500;
	if (duration > 0) {
		setTimeout(() => {
			dismissToast(id);
		}, duration);
	}

	return id;
}
