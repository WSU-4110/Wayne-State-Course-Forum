BEGIN;

-- Add AI moderation fields to the reports table.
ALTER TABLE reports
    ADD COLUMN ai_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    ADD COLUMN ai_flagged BOOLEAN,
    ADD COLUMN ai_categories JSONB,
    ADD COLUMN ai_category_scores JSONB,
    ADD COLUMN ai_model VARCHAR(100),
    ADD COLUMN ai_analyzed_at TIMESTAMPTZ;

-- Restrict AI moderation status values.
ALTER TABLE reports
    ADD CONSTRAINT reports_ai_status_check
    CHECK (ai_status IN ('pending', 'completed', 'failed'));

-- Index AI moderation status for efficient filtering.
CREATE INDEX idx_reports_ai_status
    ON reports(ai_status);

COMMIT;
