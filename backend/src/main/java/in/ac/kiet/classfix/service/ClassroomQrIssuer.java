package in.ac.kiet.classfix.service;

import java.security.SecureRandom;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class ClassroomQrIssuer {

    private final SecureRandom secureRandom = new SecureRandom();
    private final String frontendUrl;

    public ClassroomQrIssuer(@Value("${classfix.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.frontendUrl = frontendUrl;
    }

    public String newToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String scanUrl(String token) {
        String origin = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
        return origin + "/report/" + token;
    }
}
