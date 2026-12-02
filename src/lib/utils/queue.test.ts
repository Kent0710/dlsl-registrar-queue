import { describe, expect, it } from 'vitest';
import type { PublicQueueTicket } from '$lib/database.types';
import { getQueueSnapshot, getTrackedTicketSummary } from './queue';

function makeTicket(
	queueNumber: number,
	status: PublicQueueTicket['status'],
	servingWindow: number | null = null
): PublicQueueTicket {
	return {
		id: `00000000-0000-0000-0000-${String(queueNumber).padStart(12, '0')}`,
		service_date: '2026-12-01',
		queue_number: queueNumber,
		ticket_code: String(queueNumber).padStart(3, '0'),
		status,
		serving_window: servingWindow,
		call_count: status === 'serving' ? 1 : 0,
		last_called_at: status === 'serving' ? '2026-12-01T01:00:00.000Z' : null,
		created_at: '2026-12-01T00:00:00.000Z',
		updated_at: '2026-12-01T00:00:00.000Z',
		completed_at: status === 'completed' ? '2026-12-01T00:30:00.000Z' : null
	};
}

describe('getQueueSnapshot', () => {
	it('partitions serving windows, waiting, and completed counts accurately', () => {
		const tickets = [
			makeTicket(1, 'completed', 1),
			makeTicket(2, 'serving', 1),
			makeTicket(6, 'serving', 3),
			makeTicket(4, 'waiting'),
			makeTicket(3, 'waiting'),
			makeTicket(5, 'no_show')
		];

		const snapshot = getQueueSnapshot(tickets);
		expect(snapshot.servingByWindow[1]?.queue_number).toBe(2);
		expect(snapshot.servingByWindow[2]).toBeUndefined();
		expect(snapshot.servingByWindow[3]?.queue_number).toBe(6);
		expect(snapshot.servingByWindow[4]).toBeUndefined();
		expect(snapshot.waiting.map((t) => t.queue_number)).toEqual([3, 4]);
		expect(snapshot.completedCount).toBe(1);
		expect(snapshot.totalActive).toBe(4);
	});
});

describe('getTrackedTicketSummary', () => {
	const tickets = [
		makeTicket(1, 'completed', 1),
		makeTicket(2, 'serving', 2),
		makeTicket(3, 'waiting'),
		makeTicket(4, 'waiting'),
		makeTicket(5, 'waiting')
	];

	it('identifies a serving ticket and its assigned window', () => {
		const summary = getTrackedTicketSummary(tickets, 2);
		expect(summary?.isServing).toBe(true);
		expect(summary?.ticket.serving_window).toBe(2);
		expect(summary?.isNext).toBe(false);
		expect(summary?.isDone).toBe(false);
	});

	it('identifies the next ticket in line with 0 ahead', () => {
		const summary = getTrackedTicketSummary(tickets, 3);
		expect(summary?.isNext).toBe(true);
		expect(summary?.aheadCount).toBe(0);
	});

	it('calculates exact people ahead for later waiting tickets', () => {
		const summary = getTrackedTicketSummary(tickets, 5);
		expect(summary?.isNext).toBe(false);
		expect(summary?.aheadCount).toBe(2);
	});

	it('identifies completed tickets as done', () => {
		const summary = getTrackedTicketSummary(tickets, 1);
		expect(summary?.isDone).toBe(true);
	});

	it('returns null when ticket is missing or untracked', () => {
		expect(getTrackedTicketSummary(tickets, null)).toBeNull();
		expect(getTrackedTicketSummary(tickets, 99)).toBeNull();
	});
});
