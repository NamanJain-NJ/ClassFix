CREATE TABLE ticket_categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(64) NOT NULL,
    label VARCHAR(160) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_ticket_categories_code UNIQUE (code)
);

INSERT INTO ticket_categories (code, label, display_order) VALUES
('AC', 'AC', 1),
('FAN', 'Fan', 2),
('SMART_BOARD', 'Smart Board', 3),
('PROJECTOR', 'Projector', 4),
('TABLE_SWITCH', 'Table Switch', 5),
('LIGHT', 'Light', 6),
('FURNITURE', 'Furniture', 7),
('ELECTRICAL', 'Electrical', 8),
('OTHER', 'Other', 9);

-- Seed registered assets for demo classrooms 205-209
INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'AC', CONCAT('AC-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'FAN', CONCAT('FAN-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'SMART_BOARD', CONCAT('SB-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'PROJECTOR', CONCAT('PROJ-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'TABLE_SWITCH', CONCAT('SW-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'LIGHT', CONCAT('LIGHT-', c.code, '-01'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'FURNITURE', CONCAT('FURN-', c.code, '-DESKS'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

INSERT INTO assets (classroom_id, asset_type, identifier, status)
SELECT c.id, 'ELECTRICAL', CONCAT('ELEC-', c.code, '-MAIN'), 'ACTIVE' FROM classrooms c WHERE c.code IN ('205', '206', '207', '208', '209');

