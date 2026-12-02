export type TicketStatus = 'waiting' | 'serving' | 'completed' | 'no_show' | 'cancelled';
export type RegistrarSystemMode = 'open' | 'lunch_break' | 'closed';

export type RegistrarStatusRow = {
	id: number;
	mode: RegistrarSystemMode;
	notice_message: string;
	updated_by: string | null;
	updated_at: string;
};

export type RegistrarWindowRow = {
	window_number: number;
	label: string;
	is_open: boolean;
	created_at: string;
	updated_at: string;
};

export type PublicQueueTicket = {
	id: string;
	service_date: string;
	queue_number: number;
	ticket_code: string;
	status: TicketStatus;
	serving_window: number | null;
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

export type AdminDirectoryEntry = {
	user_id: string;
	email: string;
	display_name: string;
	role: 'registrar' | 'supervisor';
	created_at: string;
	is_master: boolean;
};

export type AdminInviteRow = {
	email: string;
	display_name: string;
	role: 'registrar' | 'supervisor';
	invited_by: string | null;
	created_at: string;
};

export type Database = {
	__InternalSupabase: {
		PostgrestVersion: '12';
	};
	public: {
		Tables: {
			admin_invites: {
				Row: AdminInviteRow;
				Insert: {
					email: string;
					display_name: string;
					role?: 'registrar' | 'supervisor';
					invited_by?: string | null;
				};
				Update: {
					display_name?: string;
					role?: 'registrar' | 'supervisor';
				};
				Relationships: [];
			};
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
			registrar_status: {
				Row: RegistrarStatusRow;
				Insert: {
					id?: number;
					mode?: RegistrarSystemMode;
					notice_message?: string;
					updated_by?: string | null;
				};
				Update: {
					mode?: RegistrarSystemMode;
					notice_message?: string;
					updated_by?: string | null;
				};
				Relationships: [];
			};
			registrar_windows: {
				Row: RegistrarWindowRow;
				Insert: {
					window_number: number;
					label: string;
					is_open?: boolean;
				};
				Update: {
					label?: string;
					is_open?: boolean;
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
					serving_window?: number | null;
					call_count?: number;
					last_called_at?: string | null;
					completed_at?: string | null;
				};
				Update: {
					status?: TicketStatus;
					serving_window?: number | null;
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
			is_registrar_supervisor: {
				Args: Record<PropertyKey, never>;
				Returns: boolean;
			};
			claim_admin_access: {
				Args: Record<PropertyKey, never>;
				Returns: boolean;
			};
			list_admin_directory: {
				Args: Record<PropertyKey, never>;
				Returns: AdminDirectoryEntry[];
			};
			invite_registrar_admin: {
				Args: {
					p_email: string;
					p_display_name: string;
					p_role?: 'registrar' | 'supervisor';
				};
				Returns: string;
			};
			revoke_registrar_admin: {
				Args: {
					p_user_id: string;
				};
				Returns: undefined;
			};
			cancel_admin_invite: {
				Args: {
					p_email: string;
				};
				Returns: undefined;
			};
			manila_today: {
				Args: Record<PropertyKey, never>;
				Returns: string;
			};
			set_registrar_status: {
				Args: {
					p_mode: RegistrarSystemMode;
					p_notice?: string;
				};
				Returns: RegistrarStatusRow;
			};
			set_window_open: {
				Args: {
					p_window: number;
					p_is_open: boolean;
				};
				Returns: RegistrarWindowRow;
			};
			add_registrar_window: {
				Args: Record<PropertyKey, never>;
				Returns: RegistrarWindowRow;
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
					p_window?: number;
					p_complete_current?: boolean;
				};
				Returns: {
					id: string;
					service_date: string;
					queue_number: number;
					ticket_code: string;
					status: TicketStatus;
					serving_window: number | null;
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
					p_window?: number | null;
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
