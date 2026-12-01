export type TicketStatus = 'waiting' | 'serving' | 'completed' | 'no_show' | 'cancelled';

export type PublicQueueTicket = {
	id: string;
	service_date: string;
	queue_number: number;
	ticket_code: string;
	status: TicketStatus;
	call_count: number;
	last_called_at: string | null;
	created_at: string;
	updated_at: string;
	completed_at: string | null;
};

export type AdminQueueTicket = PublicQueueTicket & {
	student_name: string;
};

export type AdminUserRow = {
	user_id: string;
	display_name: string;
	role: 'registrar' | 'supervisor';
	created_at: string;
};

export type Database = {
	__InternalSupabase: {
		PostgrestVersion: '12';
	};
	public: {
		Tables: {
			admin_users: {
				Row: AdminUserRow;
				Insert: {
					user_id: string;
					display_name: string;
					role?: 'registrar' | 'supervisor';
				};
				Update: {
					display_name?: string;
					role?: 'registrar' | 'supervisor';
				};
				Relationships: [];
			};
			queue_tickets: {
				Row: PublicQueueTicket;
				Insert: {
					id?: string;
					service_date?: string;
					queue_number: number;
					ticket_code: string;
					status?: TicketStatus;
					call_count?: number;
					last_called_at?: string | null;
					completed_at?: string | null;
				};
				Update: {
					status?: TicketStatus;
					call_count?: number;
					last_called_at?: string | null;
					completed_at?: string | null;
				};
				Relationships: [];
			};
			queue_ticket_students: {
				Row: {
					ticket_id: string;
					student_name: string;
					created_by: string | null;
					created_at: string;
				};
				Insert: {
					ticket_id: string;
					student_name: string;
					created_by?: string | null;
				};
				Update: {
					student_name?: string;
				};
				Relationships: [
					{
						foreignKeyName: 'queue_ticket_students_ticket_id_fkey';
						columns: ['ticket_id'];
						isOneToOne: true;
						referencedRelation: 'queue_tickets';
						referencedColumns: ['id'];
					}
				];
			};
		};
		Views: {
			[_ in never]: never;
		};
		Functions: {
			is_registrar_admin: {
				Args: Record<PropertyKey, never>;
				Returns: boolean;
			};
			manila_today: {
				Args: Record<PropertyKey, never>;
				Returns: string;
			};
			enqueue_student: {
				Args: {
					p_student_name: string;
				};
				Returns: {
					id: string;
					service_date: string;
					queue_number: number;
					ticket_code: string;
					status: TicketStatus;
					call_count: number;
					last_called_at: string | null;
					created_at: string;
					student_name: string;
				}[];
			};
			call_next_ticket: {
				Args: {
					p_complete_current?: boolean;
				};
				Returns: {
					id: string;
					service_date: string;
					queue_number: number;
					ticket_code: string;
					status: TicketStatus;
					call_count: number;
					last_called_at: string | null;
					created_at: string;
					student_name: string;
				}[];
			};
			recall_ticket: {
				Args: {
					p_ticket_id: string;
				};
				Returns: PublicQueueTicket;
			};
			update_ticket_status: {
				Args: {
					p_ticket_id: string;
					p_status: TicketStatus;
				};
				Returns: PublicQueueTicket;
			};
		};
		Enums: {
			[_ in never]: never;
		};
		CompositeTypes: {
			[_ in never]: never;
		};
	};
};
