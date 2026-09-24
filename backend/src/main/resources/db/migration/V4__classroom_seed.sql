-- Configurable org and classroom rows. MCA First Year A–E → 205–209 is seed data, not application logic.

INSERT INTO departments (code, name)
VALUES ('SCA', 'School of Computer Applications');

INSERT INTO programs (department_id, code, name)
SELECT id, 'MCA', 'Master of Computer Applications'
FROM departments
WHERE code = 'SCA';

INSERT INTO sections (program_id, year_label, name)
SELECT p.id, 'First Year', section_name
FROM programs p
         CROSS JOIN (
    SELECT 'A' AS section_name
    UNION ALL
    SELECT 'B'
    UNION ALL
    SELECT 'C'
    UNION ALL
    SELECT 'D'
    UNION ALL
    SELECT 'E'
) names
WHERE p.code = 'MCA';

INSERT INTO classrooms (code, label, building, floor, active)
VALUES ('205', 'Classroom 205', NULL, NULL, TRUE),
       ('206', 'Classroom 206', NULL, NULL, TRUE),
       ('207', 'Classroom 207', NULL, NULL, TRUE),
       ('208', 'Classroom 208', NULL, NULL, TRUE),
       ('209', 'Classroom 209', NULL, NULL, TRUE);

INSERT INTO classroom_assignments (section_id, classroom_id, effective_from)
SELECT s.id, c.id, DATE '2026-07-01'
FROM sections s
         INNER JOIN programs p ON p.id = s.program_id AND p.code = 'MCA'
         INNER JOIN classrooms c ON ((s.name = 'A' AND c.code = '205')
    OR (s.name = 'B' AND c.code = '206')
    OR (s.name = 'C' AND c.code = '207')
    OR (s.name = 'D' AND c.code = '208')
    OR (s.name = 'E' AND c.code = '209'))
WHERE s.year_label = 'First Year';

INSERT INTO quickfix_categories (code, label, active)
VALUES ('PROJECTOR', 'Projector', TRUE),
       ('FURNITURE', 'Furniture', TRUE),
       ('ELECTRICAL', 'Electrical', TRUE),
       ('NETWORK', 'Network', TRUE),
       ('HVAC', 'Air conditioning / ventilation', TRUE),
       ('OTHER', 'Other', TRUE);
