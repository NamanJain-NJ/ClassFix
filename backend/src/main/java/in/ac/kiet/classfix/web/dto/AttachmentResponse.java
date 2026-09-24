package in.ac.kiet.classfix.web.dto;

public record AttachmentResponse(
        String id, String originalFilename, String contentType, long byteSize, String url) {}

