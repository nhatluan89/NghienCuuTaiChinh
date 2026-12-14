-- Schema for Stock Investment Demand Intelligence (Cloudflare D1)

CREATE TABLE IF NOT EXISTS specs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plan_tasks (
  id TEXT PRIMARY KEY,
  phase INTEGER NOT NULL,
  phase_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  output_target TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hypotheses (
  id TEXT PRIMARY KEY,
  statement TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'untested',
  confidence TEXT NOT NULL DEFAULT 'low',
  unknowns TEXT NOT NULL DEFAULT '',
  next_experiment TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS evidences (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  collected_date TEXT NOT NULL,
  raw_quote TEXT NOT NULL,
  pain_summary TEXT NOT NULL,
  need_category TEXT NOT NULL,
  segment_code TEXT NOT NULL,
  capital_tier TEXT NOT NULL,
  investor_type TEXT NOT NULL,
  severity INTEGER NOT NULL DEFAULT 3,
  existing_solution TEXT NOT NULL DEFAULT '',
  active_seeking INTEGER NOT NULL DEFAULT 0,
  evidence_level TEXT NOT NULL DEFAULT 'E1',
  hypothesis_id TEXT,
  stance TEXT NOT NULL DEFAULT 'supporting',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  http_status INTEGER,
  verification_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS competitors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  product TEXT NOT NULL,
  public_price TEXT NOT NULL,
  target_customer TEXT NOT NULL,
  value_promise TEXT NOT NULL,
  differentiator TEXT NOT NULL,
  limitations TEXT NOT NULL,
  source_url TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS offers (
  slug TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  target_segment TEXT NOT NULL,
  value_proposition TEXT NOT NULL,
  deliverables TEXT NOT NULL,
  price_label TEXT NOT NULL,
  price_vnd INTEGER NOT NULL DEFAULT 1000000,
  duration_label TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  views_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS funnel_leads (
  id TEXT PRIMARY KEY,
  offer_slug TEXT NOT NULL,
  utm_source TEXT NOT NULL DEFAULT 'direct',
  full_name TEXT NOT NULL,
  contact_channel TEXT NOT NULL,
  segment_guess TEXT NOT NULL DEFAULT 'B',
  capital_tier TEXT NOT NULL,
  last_difficulty TEXT NOT NULL,
  how_handled TEXT NOT NULL,
  loss_time_or_money TEXT NOT NULL,
  past_paid_solution TEXT NOT NULL,
  why_unsatisfied TEXT NOT NULL,
  hiring_trigger TEXT NOT NULL,
  preferred_format TEXT NOT NULL DEFAULT '1 buổi 1:1 (2h)',
  stage TEXT NOT NULL DEFAULT 'responded',
  paid_amount_vnd INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS segment_scores (
  segment_code TEXT PRIMARY KEY,
  segment_name TEXT NOT NULL,
  pain_score INTEGER NOT NULL DEFAULT 0,
  frequency_score INTEGER NOT NULL DEFAULT 0,
  urgency_score INTEGER NOT NULL DEFAULT 0,
  wtp_score INTEGER NOT NULL DEFAULT 0,
  reachability_score INTEGER NOT NULL DEFAULT 0,
  delivery_score INTEGER NOT NULL DEFAULT 0,
  retention_score INTEGER NOT NULL DEFAULT 0,
  decision TEXT NOT NULL DEFAULT 'PENDING',
  rationale TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evidences_level ON evidences(evidence_level);
CREATE INDEX IF NOT EXISTS idx_evidences_hyp ON evidences(hypothesis_id, stance);
CREATE INDEX IF NOT EXISTS idx_evidences_verify ON evidences(verification_status);
CREATE INDEX IF NOT EXISTS idx_leads_offer_stage ON funnel_leads(offer_slug, stage);
