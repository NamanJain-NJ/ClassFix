CREATE TABLE attachment_contents (
    attachment_id BIGINT NOT NULL PRIMARY KEY,
    image_bytes LONGBLOB NOT NULL,
    CONSTRAINT fk_attachment_contents_attachment
        FOREIGN KEY (attachment_id) REFERENCES attachments (id) ON DELETE CASCADE
);
