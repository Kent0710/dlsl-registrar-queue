import { describe, expect, it } from 'vitest';
import {
	adminLoginSchema,
	enqueueStudentSchema,
	formatTicketCode,
	ticketIdSchema,
	ticketLookupSchema
} from './queue';

describe('enqueueStudentSchema', () => {
	it('accepts and normalizes valid Filipino and international names', () => {
		const result = enqueueStudentSchema.safeParse({
			studentName: '   Ma.   Dela   Cruz-Santos   '
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.studentName).toBe('Ma. Dela Cruz-Santos');
		}
	});

	it('accepts accented characters and apostrophes', () => {
		const result = enqueueStudentSchema.safeParse({
			studentName: "Niño O'Connor"
		});
		expect(result.success).toBe(true);
	});

	it('rejects names shorter than 2 characters', () => {
		const result = enqueueStudentSchema.safeParse({ studentName: ' A ' });
		expect(result.success).toBe(false);
	});

	it('rejects names with disallowed symbols or HTML tags', () => {
		const result = enqueueStudentSchema.safeParse({ studentName: '<script>alert(1)</script>' });
		expect(result.success).toBe(false);
	});
});

describe('ticketLookupSchema', () => {
	it('parses plain integers, zero-padded codes, and Q-prefixed codes', () => {
		expect(ticketLookupSchema.parse('7')).toBe(7);
		expect(ticketLookupSchema.parse('014')).toBe(14);
		expect(ticketLookupSchema.parse('Q-025')).toBe(25);
		expect(ticketLookupSchema.parse(' q003 ')).toBe(3);
	});

	it('rejects zero, negative values, and non-numeric strings', () => {
		expect(ticketLookupSchema.safeParse('0').success).toBe(false);
		expect(ticketLookupSchema.safeParse('-1').success).toBe(false);
		expect(ticketLookupSchema.safeParse('abc').success).toBe(false);
		expect(ticketLookupSchema.safeParse('10000').success).toBe(false);
	});
});

describe('adminLoginSchema and ticketIdSchema', () => {
	it('validates registrar email and password', () => {
		expect(
			adminLoginSchema.safeParse({
				email: 'registrar@dlsl.edu.ph',
				password: 'securepassword'
			}).success
		).toBe(true);

		expect(
			adminLoginSchema.safeParse({
				email: 'not-an-email',
				password: '123'
			}).success
		).toBe(false);
	});

	it('validates UUID format for ticket IDs', () => {
		expect(
			ticketIdSchema.safeParse({ ticketId: '550e8400-e29b-41d4-a716-446655440000' }).success
		).toBe(true);
		expect(ticketIdSchema.safeParse({ ticketId: 'not-a-uuid' }).success).toBe(false);
	});

	it('formats queue numbers with zero padding', () => {
		expect(formatTicketCode(1)).toBe('001');
		expect(formatTicketCode(42)).toBe('042');
		expect(formatTicketCode(1050)).toBe('1050');
	});
});
