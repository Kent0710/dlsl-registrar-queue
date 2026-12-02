import { describe, expect, it } from 'vitest';
import {
	adminLoginSchema,
	cancelInviteSchema,
	enqueueStudentSchema,
	formatTicketCode,
	inviteAdminSchema,
	revokeAdminSchema,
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

	it('formats queue numbers without leading zeros', () => {
		expect(formatTicketCode(1)).toBe('1');
		expect(formatTicketCode(42)).toBe('42');
		expect(formatTicketCode(1050)).toBe('1050');
	});
});

describe('staff access schemas', () => {
	it('normalizes email and display name when inviting registrar personnel', () => {
		const result = inviteAdminSchema.safeParse({
			email: '  Registrar.Staff@DLSL.EDU.PH ',
			displayName: '  Maria   Santos  ',
			role: 'registrar'
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data).toEqual({
				email: 'registrar.staff@dlsl.edu.ph',
				displayName: 'Maria Santos',
				role: 'registrar'
			});
		}
	});

	it('rejects invalid email or short display name when inviting personnel', () => {
		expect(
			inviteAdminSchema.safeParse({
				email: 'not-an-email',
				displayName: 'Maria Santos',
				role: 'registrar'
			}).success
		).toBe(false);

		expect(
			inviteAdminSchema.safeParse({
				email: 'staff@dlsl.edu.ph',
				displayName: 'A',
				role: 'supervisor'
			}).success
		).toBe(false);
	});

	it('validates revokeAdminSchema UUID and cancelInviteSchema email normalization', () => {
		expect(
			revokeAdminSchema.safeParse({ userId: '550e8400-e29b-41d4-a716-446655440000' }).success
		).toBe(true);
		expect(revokeAdminSchema.safeParse({ userId: 'bad-id' }).success).toBe(false);

		const cancelResult = cancelInviteSchema.safeParse({ email: '  Staff@DLSL.EDU.PH ' });
		expect(cancelResult.success).toBe(true);
		if (cancelResult.success) {
			expect(cancelResult.data.email).toBe('staff@dlsl.edu.ph');
		}
	});
});
