package in.ac.kiet.classfix.bootstrap;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import in.ac.kiet.classfix.repository.UserRepository;
import in.ac.kiet.classfix.service.AuthenticationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String email;
    private final String password;
    private final String name;

    public AdminBootstrap(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${classfix.bootstrap.admin.email:}") String email,
            @Value("${classfix.bootstrap.admin.password:}") String password,
            @Value("${classfix.bootstrap.admin.name:Administrator}") String name) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.password = password;
        this.name = name;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (userRepository.existsByRole(UserRole.ADMIN)) {
            return;
        }
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            log.warn(
                    "No administrator exists. Set CLASSFIX_BOOTSTRAP_ADMIN_EMAIL and CLASSFIX_BOOTSTRAP_ADMIN_PASSWORD to create the first admin. No default account is created.");
            return;
        }
        if (password.length() < 12) {
            throw new IllegalStateException("Bootstrap admin password must be at least 12 characters");
        }
        User admin = new User();
        admin.setEmail(AuthenticationService.normalizeEmail(email));
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setDisplayName(name.isBlank() ? "Administrator" : name.trim());
        admin.setRole(UserRole.ADMIN);
        admin.setStatus(UserStatus.ACTIVE);
        userRepository.save(admin);
        log.info("Created the first administrator from environment configuration");
    }
}
