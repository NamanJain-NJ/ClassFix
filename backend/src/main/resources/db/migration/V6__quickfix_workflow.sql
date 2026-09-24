CREATE TABLE quickfix_requests (
    id BIGINT NOT NULL AUTO_INCREMENT,
    ticket_id BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    requested_by_id BIGINT NOT NULL,
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_by_id BIGINT NULL,
    reviewed_at TIMESTAMP NULL,
    review_reason VARCHAR(1000) NULL,
    assigned_worker_id BIGINT NULL,
    assigned_at TIMESTAMP NULL,
    resolved_at TIMESTAMP NULL,
    resolution_note VARCHAR(2000) NULL,
    verified_by_id BIGINT NULL,
    verified_at TIMESTAMP NULL,
    verification_note VARCHAR(1000) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_qfr_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id),
    CONSTRAINT fk_qfr_requested_by FOREIGN KEY (requested_by_id) REFERENCES users (id),
    CONSTRAINT fk_qfr_reviewed_by FOREIGN KEY (reviewed_by_id) REFERENCES users (id),
    CONSTRAINT fk_qfr_worker FOREIGN KEY (assigned_worker_id) REFERENCES users (id),
    CONSTRAINT fk_qfr_verified_by FOREIGN KEY (verified_by_id) REFERENCES users (id)
);

CREATE INDEX ix_quickfix_requests_ticket ON quickfix_requests (ticket_id);
CREATE INDEX ix_quickfix_requests_status ON quickfix_requests (status);
CREATE INDEX ix_quickfix_requests_worker ON quickfix_requests (assigned_worker_id);
CREATE INDEX ix_quickfix_requests_requested_by ON quickfix_requests (requested_by_id);

CREATE TABLE quickfix_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    request_id BIGINT NOT NULL,
    from_status VARCHAR(32) NULL,
    to_status VARCHAR(32) NOT NULL,
    actor_id BIGINT NOT NULL,
    note VARCHAR(1000) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_qfe_request FOREIGN KEY (request_id) REFERENCES quickfix_requests (id),
    CONSTRAINT fk_qfe_actor FOREIGN KEY (actor_id) REFERENCES users (id)
);

CREATE INDEX ix_quickfix_events_request ON quickfix_events (request_id, created_at);

