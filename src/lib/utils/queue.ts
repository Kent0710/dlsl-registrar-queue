import type { PublicQueueTicket } from '$lib/database.types';

export function getManilaDateKey(date: Date = new Date()): string {
	const formatter = new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Asia/Manila',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	});
	return formatter.format(date);
}

export interface TrackedTicketSummary {
	ticket: PublicQueueTicket;
	aheadCount: number;
	isServing: boolean;
	isNext: boolean;
	isDone: boolean;
}

export function getQueueSnapshot<T extends PublicQueueTicket>(tickets: T[]) {
	const sorted = [...tickets].sort((a, b) => a.queue_number - b.queue_number);
	const servingList = sorted.filter((t) => t.status === 'serving');
	const servingByWindow: Record<number, T> = {};

	for (const ticket of servingList) {
		const win = ticket.serving_window ?? 1;
		servingByWindow[win] = ticket;
	}

	const serving = servingList[servingList.length - 1] ?? null;
	const waiting = sorted.filter((t) => t.status === 'waiting');
	const completedCount = sorted.filter((t) => t.status === 'completed').length;

	return {
		serving,
		servingList,
		servingByWindow,
		waiting,
		completedCount,
		totalActive: servingList.length + waiting.length
	};
}

export function getTrackedTicketSummary(
	tickets: PublicQueueTicket[],
	trackedQueueNumber: number | null
): TrackedTicketSummary | null {
	if (trackedQueueNumber === null) return null;

	const ticket = tickets.find((t) => t.queue_number === trackedQueueNumber);
	if (!ticket) return null;

	const waiting = tickets
		.filter((t) => t.status === 'waiting')
		.sort((a, b) => a.queue_number - b.queue_number);

	const waitingIndex = waiting.findIndex((t) => t.id === ticket.id);
	const aheadCount = waitingIndex >= 0 ? waitingIndex : 0;

	return {
		ticket,
		aheadCount,
		isServing: ticket.status === 'serving',
		isNext: ticket.status === 'waiting' && waitingIndex === 0,
		isDone:
			ticket.status === 'completed' ||
			ticket.status === 'no_show' ||
			ticket.status === 'cancelled'
	};
}

export function formatManilaTime(isoTimestamp: string | null): string {
	if (!isoTimestamp) return '--';
	return new Intl.DateTimeFormat('en-PH', {
		timeZone: 'Asia/Manila',
		hour: 'numeric',
		minute: '2-digit',
		hour12: true
	}).format(new Date(isoTimestamp));
}
