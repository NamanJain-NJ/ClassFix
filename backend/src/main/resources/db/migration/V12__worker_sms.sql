ALTER TABLE users ADD COLUMN sms_number VARCHAR(16);

CREATE TABLE sms_assignment_alerts (
    assignment_id BIGINT NOT NULL PRIMARY KEY,
    recipient_number VARCHAR(16) NOT NULL,
    state VARCHAR(16) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_sms_alert_assignment FOREIGN KEY (assignment_id) REFERENCES ticket_assignments (id)
);
CREATE INDEX idx_sms_alerts_pending ON sms_assignment_alerts (state, next_attempt_at);
