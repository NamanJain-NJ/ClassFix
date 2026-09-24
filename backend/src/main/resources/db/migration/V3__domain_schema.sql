CREATE TABLE roles (
    code VARCHAR(32) NOT NULL,
    label VARCHAR(64) NOT NULL,
    PRIMARY KEY (code)
);

INSERT INTO roles (code, label)
VALUES ('CR', 'Class Representative'),
       ('MAINTENANCE_WORKER', 'Maintenance worker'),
       ('ADMIN', 'Administrator');

ALTER TABLE users
    ADD CONSTRAINT fk_users_role FOREIGN KEY (role) REFERENCES roles (code);

CREATE TABLE departments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(32) NOT NULL,
    name VARCHAR(160) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_departments_code UNIQUE (code)
);

CREATE TABLE programs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    department_id BIGINT NOT NULL,
    code VARCHAR(32) NOT NULL,
    name VARCHAR(160) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_programs_department_code UNIQUE (department_id, code),
    CONSTRAINT fk_programs_department FOREIGN KEY (department_id) REFERENCES departments (id)
);

CREATE TABLE sections (
    id BIGINT NOT NULL AUTO_INCREMENT,
    program_id BIGINT NOT NULL,
    year_label VARCHAR(64) NOT NULL,
    name VARCHAR(32) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_sections_program_year_name UNIQUE (program_id, year_label, name),
    CONSTRAINT fk_sections_program FOREIGN KEY (program_id) REFERENCES programs (id)
);

CREATE TABLE classrooms (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(32) NOT NULL,
    label VARCHAR(160) NOT NULL,
    building VARCHAR(120) NULL,
    floor VARCHAR(32) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_classrooms_code UNIQUE (code)
);

CREATE TABLE classroom_assignments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    section_id BIGINT NOT NULL,
    classroom_id BIGINT NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_classroom_assignments_span UNIQUE (section_id, classroom_id, effective_from),
    CONSTRAINT fk_ca_section FOREIGN KEY (section_id) REFERENCES sections (id),
    CONSTRAINT fk_ca_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id)
);

CREATE INDEX ix_classroom_assignments_classroom ON classroom_assignments (classroom_id, effective_to);
CREATE INDEX ix_classroom_assignments_section ON classroom_assignments (section_id, effective_to);

CREATE TABLE cr_classroom_assignments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    classroom_id BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_cr_classroom UNIQUE (user_id, classroom_id),
    CONSTRAINT fk_crca_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_crca_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id)
);

CREATE INDEX ix_cr_classroom_assignments_classroom ON cr_classroom_assignments (classroom_id);

CREATE TABLE classroom_qr (
    id BIGINT NOT NULL AUTO_INCREMENT,
    classroom_id BIGINT NOT NULL,
    token VARCHAR(64) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at TIMESTAMP NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_classroom_qr_token UNIQUE (token),
    CONSTRAINT fk_cqr_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id)
);

CREATE INDEX ix_classroom_qr_classroom ON classroom_qr (classroom_id, revoked_at);

CREATE TABLE assets (
    id BIGINT NOT NULL AUTO_INCREMENT,
    classroom_id BIGINT NOT NULL,
    asset_type VARCHAR(64) NOT NULL,
    identifier VARCHAR(80) NOT NULL,
    status VARCHAR(16) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_assets_classroom_identifier UNIQUE (classroom_id, identifier),
    CONSTRAINT fk_assets_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id)
);

CREATE INDEX ix_assets_classroom ON assets (classroom_id, status);

CREATE TABLE quickfix_categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(64) NOT NULL,
    label VARCHAR(160) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_quickfix_categories_code UNIQUE (code)
);

CREATE TABLE tickets (
    id BIGINT NOT NULL AUTO_INCREMENT,
    classroom_id BIGINT NOT NULL,
    reporter_id BIGINT NOT NULL,
    asset_id BIGINT NULL,
    category VARCHAR(64) NOT NULL,
    priority VARCHAR(16) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    status VARCHAR(32) NOT NULL,
    description VARCHAR(4000) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_tickets_classroom FOREIGN KEY (classroom_id) REFERENCES classrooms (id),
    CONSTRAINT fk_tickets_reporter FOREIGN KEY (reporter_id) REFERENCES users (id),
    CONSTRAINT fk_tickets_asset FOREIGN KEY (asset_id) REFERENCES assets (id) ON DELETE SET NULL
);

CREATE INDEX ix_tickets_status_created ON tickets (status, created_at);
CREATE INDEX ix_tickets_reporter ON tickets (reporter_id, created_at);
CREATE INDEX ix_tickets_classroom ON tickets (classroom_id, created_at);
CREATE INDEX ix_tickets_channel_status ON tickets (channel, status);

CREATE TABLE ticket_assignments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    ticket_id BIGINT NOT NULL,
    worker_id BIGINT NOT NULL,
    assigned_by_id BIGINT NOT NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_ta_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id),
    CONSTRAINT fk_ta_worker FOREIGN KEY (worker_id) REFERENCES users (id),
    CONSTRAINT fk_ta_assigned_by FOREIGN KEY (assigned_by_id) REFERENCES users (id)
);

CREATE INDEX ix_ticket_assignments_worker ON ticket_assignments (worker_id, ended_at);
CREATE INDEX ix_ticket_assignments_ticket ON ticket_assignments (ticket_id, ended_at);

CREATE TABLE ticket_events (
    id BIGINT NOT NULL AUTO_INCREMENT,
    ticket_id BIGINT NOT NULL,
    from_status VARCHAR(32) NULL,
    to_status VARCHAR(32) NOT NULL,
    actor_id BIGINT NOT NULL,
    note VARCHAR(4000) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_te_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id),
    CONSTRAINT fk_te_actor FOREIGN KEY (actor_id) REFERENCES users (id)
);

CREATE INDEX ix_ticket_events_ticket ON ticket_events (ticket_id, created_at);

CREATE TABLE attachments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    ticket_id BIGINT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_key VARCHAR(80) NOT NULL,
    content_type VARCHAR(127) NOT NULL,
    byte_size BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_attachments_stored_key UNIQUE (stored_key),
    CONSTRAINT fk_attachments_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id)
);

CREATE INDEX ix_attachments_ticket ON attachments (ticket_id);

CREATE TABLE notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    recipient_id BIGINT NOT NULL,
    type VARCHAR(64) NOT NULL,
    ticket_id BIGINT NULL,
    read_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_notifications_recipient FOREIGN KEY (recipient_id) REFERENCES users (id),
    CONSTRAINT fk_notifications_ticket FOREIGN KEY (ticket_id) REFERENCES tickets (id)
);

CREATE INDEX ix_notifications_recipient ON notifications (recipient_id, read_at, created_at);

CREATE TABLE audit_log (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_id BIGINT NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    ip_address VARCHAR(45) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users (id)
);

CREATE INDEX ix_audit_entity ON audit_log (entity_type, entity_id);
CREATE INDEX ix_audit_created ON audit_log (created_at);
CREATE INDEX ix_audit_actor ON audit_log (actor_id, created_at);
