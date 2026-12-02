import { z } from 'zod';

const NAME_ALLOWED_PATTERN = /^[\p{L}\p{M}\s.'-]+$/u;

export const enqueueStudentSchema = z.object({
	studentName: z
		.string()
		.transform((val) => val.trim().replace(/\s+/g, ' '))
		.pipe(
			z
				.string()
				.min(2, 'Enter at least 2 characters for the student name.')
				.max(120, 'Student name must not exceed 120 characters.')
				.regex(NAME_ALLOWED_PATTERN, 'Use letters, spaces, periods, hyphens, or apostrophes only.')
		)
});

export const ticketLookupSchema = z
	.string()
	.transform((val) => val.trim().toUpperCase().replace(/^Q-?/, ''))
	.pipe(
		z
			.string()
			.regex(/^\d{1,4}$/, 'Enter a valid queue number (for example, 001 or 14).')
			.transform((val) => Number.parseInt(val, 10))
			.refine((num) => num >= 1 && num <= 9999, 'Queue number must be between 1 and 9999.')
	);

export const adminLoginSchema = z.object({
	email: z.string().trim().email('Enter a valid registrar email address.'),
	password: z.string().min(6, 'Password must be at least 6 characters.')
});

export const ticketIdSchema = z.object({
	ticketId: z.string().uuid('Invalid ticket identifier.')
});

export const windowNumberSchema = z.coerce
	.number()
	.int()
	.min(1, 'Select a valid window (1 to 12).')
	.max(12, 'Select a valid window (1 to 12).');

export const toggleWindowSchema = z.object({
	windowNumber: windowNumberSchema,
	isOpen: z.enum(['true', 'false']).transform((v) => v === 'true')
});

export const systemStatusSchema = z.object({
	mode: z.enum(['open', 'lunch_break', 'closed']),
	noticeMessage: z
		.string()
		.transform((val) => val.trim())
		.pipe(z.string().max(200, 'Notice message must not exceed 200 characters.'))
});

export const inviteAdminSchema = z.object({
	email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
	displayName: z
		.string()
		.transform((val) => val.trim().replace(/\s+/g, ' '))
		.pipe(
			z
				.string()
				.min(2, 'Enter at least 2 characters for the display name.')
				.max(120, 'Display name must not exceed 120 characters.')
		),
	role: z.enum(['registrar', 'supervisor']).default('registrar')
});

export const revokeAdminSchema = z.object({
	userId: z.string().uuid('Invalid user identifier.')
});

export const cancelInviteSchema = z.object({
	email: z.string().trim().toLowerCase().email('Invalid email address.')
});

export const callWindowSchema = z.object({
	windowNumber: windowNumberSchema
});

export const serveTicketAtWindowSchema = z.object({
	ticketId: z.string().uuid('Invalid ticket identifier.'),
	windowNumber: windowNumberSchema
});

export const ticketStatusSchema = z.object({
	ticketId: z.string().uuid('Invalid ticket identifier.'),
	status: z.enum(['waiting', 'serving', 'completed', 'no_show', 'cancelled'])
});

export function formatTicketCode(queueNumber: number): string {
	return String(queueNumber);
}
