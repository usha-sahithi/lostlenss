import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Never crash to a white screen when env vars are missing: build with placeholders and
// expose a flag so the app can show a setup notice instead of failing at module load.
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const url = supabaseUrl || 'https://placeholder.supabase.co';
const key = supabaseAnonKey || 'placeholder-anon-key';

export const supabase = createClient(url, key);

export type Category =
  | 'Electronics'
  | 'Bags'
  | 'Wallets'
  | 'Keys'
  | 'Documents'
  | 'Jewellery'
  | 'Clothing'
  | 'Accessories'
  | 'Books'
  | 'Other';

export const CATEGORIES: Category[] = [
  'Electronics',
  'Bags',
  'Wallets',
  'Keys',
  'Documents',
  'Jewellery',
  'Clothing',
  'Accessories',
  'Books',
  'Other',
];

export type ReportType = 'lost' | 'found';

export type ItemStatus = 'active' | 'matched' | 'verification' | 'recovered' | 'removed';

export type WorkflowStage =
  | 'submitted'
  | 'analyzed'
  | 'matched'
  | 'verification'
  | 'recovery'
  | 'recovered';

export interface Item {
  id: string;
  user_id: string;
  report_type: ReportType;
  item_name: string;
  category: string;
  description: string;
  colour: string | null;
  brand: string | null;
  public_characteristics: string | null;
  private_characteristics: string | null;
  finder_contact: string | null;
  location: string;
  event_date: string;
  event_time: string | null;
  contact_preference: string;
  image_urls: string[];
  status: ItemStatus;
  workflow_stage: WorkflowStage;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  profiles?: { display_name: string } | null;
}

export type MatchStatus =
  | 'pending'
  | 'verification'
  | 'approved'
  | 'rejected'
  | 'dismissed'
  | 'recovered';

export interface ScoreBreakdown {
  imageSimilarity: number;
  descriptionSimilarity: number;
  locationSimilarity: number;
  timeSimilarity: number;
}

export interface Match {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  confidence_score: number;
  score_breakdown: ScoreBreakdown;
  similar_traits: string[];
  explanation: string;
  engine: 'gemini' | 'rule-based';
  status: MatchStatus;
  created_at: string;
  lost_item?: Item;
  found_item?: Item;
}

export type VerificationAssessmentStatus = 'pending' | 'approved' | 'rejected' | 'flagged';
export type VerificationReviewStatus = 'awaiting_review' | 'approved' | 'rejected';

export interface VerificationAnswer {
  question: string;
  answer: string;
  evaluatorNote: string;
  result: 'match' | 'mismatch' | 'unverified';
}

export interface Verification {
  id: string;
  match_id: string;
  claimant_id: string;
  finder_id: string;
  assessment_status: VerificationAssessmentStatus;
  review_status: VerificationReviewStatus;
  answers: VerificationAnswer[];
  assessment: { summary: string; consistentCount: number; inconsistentCount: number; flagged: boolean };
  created_at: string;
}

export type NotificationType =
  | 'potential_match'
  | 'verification_request'
  | 'verification_update'
  | 'recovery_update'
  | 'report_status';

export interface AppNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  message: string;
  related_item_id: string | null;
  related_match_id: string | null;
  is_read: boolean;
  created_at: string;
}

export type RecoveryStatus =
  | 'arranging'
  | 'handover_scheduled'
  | 'handed_over'
  | 'recovered'
  | 'cancelled';

export interface TimelineEvent {
  label: string;
  at: string;
  detail?: string;
}

export interface Recovery {
  id: string;
  match_id: string;
  status: RecoveryStatus;
  timeline: TimelineEvent[];
  confirmed_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentLog {
  id: string;
  agent_name: string;
  workflow_id: string;
  status: 'success' | 'error' | 'skipped';
  message: string;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export interface Profile {
  id: string;
  display_name: string;
  role: 'user' | 'admin';
  created_at: string;
}

export const matchBand = (score: number): { label: string; cls: string } => {
  if (score >= 85) return { label: 'Strong Match', cls: 'bg-success-light text-success' };
  if (score >= 65) return { label: 'Possible Match', cls: 'bg-primary/10 text-deep' };
  if (score >= 40) return { label: 'Weak Match', cls: 'bg-warning-light text-warning' };
  return { label: 'Below Threshold', cls: 'bg-softgrey text-ink/60' };
};

export const categoryChipCls = (cat: string): string => {
  switch (cat) {
    case 'Electronics':
      return 'bg-primary/10 text-deep';
    case 'Bags':
      return 'bg-success-light text-success';
    case 'Wallets':
      return 'bg-warning-light text-warning';
    case 'Keys':
      return 'bg-error-light text-error';
    default:
      return 'bg-softgrey text-ink';
  }
};

export const statusChipCls = (status: string): string => {
  switch (status) {
    case 'active':
      return 'bg-primary/10 text-deep';
    case 'matched':
    case 'verification':
      return 'bg-warning-light text-warning';
    case 'recovered':
      return 'bg-success-light text-success';
    case 'removed':
      return 'bg-error-light text-error';
    default:
      return 'bg-softgrey text-ink';
  }
};
