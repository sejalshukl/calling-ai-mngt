export interface AgentSummary {
  id: number;
  organization_id: number;
  name: string;
  phone_number: string | null;
  call_type: string;
  status: string;
}

export interface CampaignItem {
  id: number;
  organization_id: number;
  agent_id: number;
  organization?: {
    id: number;
    name: string;
    concurrency_limit: number;
  };
  agent?: {
    id: number;
    name: string;
    call_type: string;
  };
  name: string;
  outbound_number: string;
  status: 'draft' | 'queued' | 'running' | 'paused' | 'stopped' | 'completed';
  max_contacts: number;
  total_contacts: number;
  processed_contacts: number;
  successful_calls: number;
  failed_calls: number;
  progress_percentage: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string | null;
}

export interface CampaignContactItem {
  id: number;
  campaign_id: number;
  phone_number: string;
  name: string | null;
  custom_fields: Record<string, string> | null;
  status: 'pending' | 'dialing' | 'answered' | 'declined' | 'failed' | 'unanswered';
  attempts: number;
  duration_seconds: number;
  last_attempt_at: string | null;
  error_message: string | null;
}

export interface ImportReport {
  imported: number;
  skipped_duplicates: number;
  skipped_active_conflict: number;
  invalid_rows: number;
  errors: string[];
}
