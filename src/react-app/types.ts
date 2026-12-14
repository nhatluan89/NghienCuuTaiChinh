export interface Offer {
  slug: string;
  code: string;
  name: string;
  tagline: string;
  target_segment: string;
  value_proposition: string;
  deliverables: string[];
  price_label: string;
  price_vnd: number;
  duration_label: string;
  is_active: number;
  views_count: number;
}

export interface SpecDoc {
  id: string;
  title: string;
  content: string;
  version: number;
  updated_at: string;
}

export interface PlanTask {
  id: string;
  phase: number;
  phase_name: string;
  title: string;
  description: string;
  status: "pending" | "in_progress" | "done" | "blocked";
  output_target: string;
  updated_at: string;
}

export interface Hypothesis {
  id: string;
  statement: string;
  status: "untested" | "supported" | "challenged" | "inconclusive";
  confidence: "low" | "medium" | "high";
  unknowns: string;
  next_experiment: string;
  updated_at: string;
  supportingVerified: number;
  contradictingVerified: number;
  verificationGatePassed: boolean;
}

export interface Evidence {
  id: string;
  title: string;
  source_url: string;
  source_platform: string;
  collected_date: string;
  raw_quote: string;
  pain_summary: string;
  need_category: string;
  segment_code: string;
  capital_tier: string;
  investor_type: string;
  severity: number;
  existing_solution: string;
  active_seeking: number;
  evidence_level: "E0" | "E1" | "E2" | "E3" | "E4" | "E5";
  hypothesis_id: string | null;
  stance: "supporting" | "contradicting" | "neutral";
  verification_status: "pending" | "verified" | "unverifiable" | "duplicate" | "promo";
  http_status: number | null;
  verification_note: string;
  created_at: string;
}

export interface Competitor {
  id: string;
  name: string;
  category: string;
  product: string;
  public_price: string;
  target_customer: string;
  value_promise: string;
  differentiator: string;
  limitations: string;
  source_url: string;
  created_at: string;
}

export interface FunnelLead {
  id: string;
  offer_slug: string;
  utm_source: string;
  full_name: string;
  contact_channel: string;
  segment_guess: string;
  capital_tier: string;
  last_difficulty: string;
  how_handled: string;
  loss_time_or_money: string;
  past_paid_solution: string;
  why_unsatisfied: string;
  hiring_trigger: string;
  preferred_format: string;
  stage: "reached" | "responded" | "discovery" | "booked" | "paid" | "satisfied";
  paid_amount_vnd: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SegmentScore {
  segment_code: string;
  segment_name: string;
  pain_score: number;
  frequency_score: number;
  urgency_score: number;
  wtp_score: number;
  reachability_score: number;
  delivery_score: number;
  retention_score: number;
  decision: "PENDING" | "CONTINUE" | "MODIFY" | "STOP";
  rationale: string;
  updated_at: string;
}

export interface OverviewData {
  integrations: {
    hasGemini: boolean;
    hasTavily: boolean;
    hasCustomPasscode: boolean;
  };
  evidencesByLevel: Array<{ evidence_level: string; cnt: number }>;
  verifyStats: Array<{ verification_status: string; cnt: number }>;
  planStats: Array<{ status: string; cnt: number }>;
  funnelStats: Array<{ stage: string; cnt: number; revenue: number }>;
  offers: Array<{ slug: string; code: string; name: string; views_count: number }>;
  totalViews: number;
  competitorsCount: number;
}
