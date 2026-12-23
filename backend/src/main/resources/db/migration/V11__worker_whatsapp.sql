ALTER TABLE users ADD COLUMN whatsapp_number VARCHAR(16);
ALTER TABLE users ADD COLUMN whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE whatsapp_assignment_alerts (
    assignment_id BIGINT NOT NULL PRIMARY KEY,
    recipient_number VARCHAR(16) NOT NULL,
    state VARCHAR(16) NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    next_attempt_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_whatsapp_alert_assignment FOREIGN KEY (assignment_id) REFERENCES ticket_assignments (id)
);
CREATE INDEX idx_whatsapp_alerts_pending ON whatsapp_assignment_alerts (state, next_attempt_at);
