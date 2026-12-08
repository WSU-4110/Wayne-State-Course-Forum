BEGIN;

-- Task 1: Add administrator roles
ALTER TABLE users
ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'user'
CHECK (role IN ('user', 'admin'));

-- Task 2: Support hiding and restoring posts
ALTER TABLE posts
ADD COLUMN is_hidden BOOLEAN NOT NULL DEFAULT FALSE;

-- Task 3: Support reporting and report management
CREATE TABLE reports (
    report_id SERIAL PRIMARY KEY,
    post_id INTEGER NOT NULL,
    reported_by INTEGER NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_by INTEGER,
    reviewed_at TIMESTAMPTZ,

    FOREIGN KEY (post_id)
        REFERENCES posts(post_id) ON DELETE CASCADE,

    FOREIGN KEY (reported_by)
        REFERENCES users(user_id),

    FOREIGN KEY (reviewed_by)
        REFERENCES users(user_id),

    CHECK (status IN ('pending', 'dismissed', 'resolved')),

    CHECK (LENGTH(TRIM(reason)) > 0)
);

-- Indexes for report retrieval
CREATE INDEX idx_reports_post_id
ON reports(post_id);

CREATE INDEX idx_reports_status
ON reports(status);

COMMIT;
