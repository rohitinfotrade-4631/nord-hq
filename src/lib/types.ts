export type UserRole = 'admin' | 'member' | 'viewer';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  active_workspace_id?: string | null;
  avatar_url?: string | null;
  created_at: string;
}

export interface WorkspaceInvite {
  id: string;
  workspace_id: string;
  token: string;
  invited_email?: string | null;
  role: UserRole;
  invited_by?: string | null;
  invited_by_name?: string | null;
  accepted_by?: string | null;
  accepted_at?: string | null;
  expires_at: string;
  created_at: string;
}

export type ClientStatus =
  | 'Lead'
  | 'Contacted'
  | 'Interested'
  | 'Active'
  | 'Completed'
  | 'Inactive';

export type PaymentStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Overdue';

export interface Client {
  id: string;
  business_name: string;
  contact_name: string;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  location?: string | null;
  website?: string | null;
  services: string[];
  deal_amount: number;
  payment_status: PaymentStatus;
  joining_date?: string | null;
  deadline?: string | null;
  status: ClientStatus;
  notes?: string | null;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export type CommunicationChannel =
  | 'WhatsApp Call'
  | 'WhatsApp Chat'
  | 'Phone Call'
  | 'Meeting'
  | 'Email'
  | 'Other';

export interface ClientCommunication {
  id: string;
  client_id: string;
  channel: CommunicationChannel;
  summary: string;
  occurred_at: string;
  created_at: string;
}

export type ProjectStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'On Hold';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Project {
  id: string;
  client_id?: string | null;
  name: string;
  description?: string | null;
  assigned_to?: string | null;
  assigned_name?: string | null;
  start_date?: string | null;
  deadline?: string | null;
  budget: number;
  status: ProjectStatus;
  progress: number;
  subtasks: Subtask[];
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentMethod = 'UPI' | 'Bank Transfer' | 'Cash' | 'Other';
export type IncomeCategory =
  | 'Client Payment'
  | 'Website Development'
  | 'Social Media Management'
  | 'Local SEO'
  | 'Reel Editing'
  | 'AI Automation'
  | 'Other Income';

export interface Payment {
  id: string;
  client_id?: string | null;
  project_id?: string | null;
  amount: number;
  payment_date: string;
  payment_method: PaymentMethod;
  category: IncomeCategory;
  is_advance: boolean;
  invoice_number?: string | null;
  notes?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export type ExpenseCategory =
  | 'Hosting'
  | 'Domains'
  | 'Software Subscriptions'
  | 'Marketing'
  | 'Employee Payments'
  | 'Travel'
  | 'Other Expenses';

export interface Expense {
  id: string;
  client_id?: string | null;
  project_id?: string | null;
  title: string;
  amount: number;
  expense_date: string;
  category: ExpenseCategory;
  notes?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteLink {
  id: string;
  label: string;
  url: string;
}

export interface NoteAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
}

export interface Note {
  id: string;
  folder: string;
  title: string;
  content: string;
  checklist: ChecklistItem[];
  links: NoteLink[];
  attachments: NoteAttachment[];
  is_pinned: boolean;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChatChannel {
  id: string;
  name: string;
  is_group: boolean;
  description?: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  sender_id?: string | null;
  sender_name: string;
  content: string;
  reply_to_id?: string | null;
  is_pinned: boolean;
  attachment_url?: string | null;
  attachment_name?: string | null;
  read_by: string[];
  created_at: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  priority: TaskPriority;
  due_date?: string | null;
  reminder_at?: string | null;
  completed: boolean;
  client_id?: string | null;
  project_id?: string | null;
  assigned_to?: string | null;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  file_path: string;
  file_url: string;
  file_size: number;
  mime_type?: string | null;
  client_id?: string | null;
  project_id?: string | null;
  uploaded_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export type CalendarEventKind = 'Reminder' | 'Schedule' | 'Note';

export interface CalendarEventRecord {
  id: string;
  title: string;
  note?: string | null;
  kind: CalendarEventKind;
  priority: TaskPriority;
  event_date: string;
  event_time?: string | null;
  notify_on_day: boolean;
  completed: boolean;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
}

export interface SplitCostItem {
  id: string;
  label: string;
  amount: number;
}

export interface SplitPartnerShare {
  id: string;
  name: string;
  percent: number;
  payout: number;
}

export interface PartnershipSplit {
  id: string;
  client_id?: string | null;
  title: string;
  gross_amount: number;
  costs: SplitCostItem[];
  total_costs: number;
  net_profit: number;
  partners: SplitPartnerShare[];
  settled: boolean;
  notes?: string | null;
  created_by_name?: string | null;
  updated_by_name?: string | null;
  created_at: string;
}

export interface ClientLedgerSummary {
  client: Client;
  totalDeal: number;
  advancePaid: number;
  totalReceived: number;
  remainingBalance: number;
  clientExpenses: number;
  netProfit: number;
  payments: Payment[];
  expenses: Expense[];
}
