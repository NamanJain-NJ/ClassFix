package in.ac.kiet.classfix.bootstrap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.repository.ClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.CrClassroomAssignmentRepository;
import in.ac.kiet.classfix.repository.UserRepository;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

class LocalDevDataSeederTest {

    @Test
    void movesLegacyCoordinatorToDedicatedEmailWithoutReplacingTheAccount() {
        User legacyCoordinator = new User();
        legacyCoordinator.setEmail("worker@classfix.local");
        legacyCoordinator.setDisplayName("Maintenance Coordinator");
        legacyCoordinator.setRole(UserRole.MAINTENANCE_WORKER);
        legacyCoordinator.setMaintenanceCoordinator(true);
        legacyCoordinator.setPasswordHash("existing-password-hash");

        UserRepository users = mock(UserRepository.class);
        when(users.findByEmailIgnoreCase("worker@classfix.local")).thenReturn(Optional.of(legacyCoordinator));
        LocalDevDataSeeder seeder = new LocalDevDataSeeder(true, true, "dev-password-for-test", users,
                mock(ClassroomAssignmentRepository.class), mock(CrClassroomAssignmentRepository.class),
                mock(PasswordEncoder.class));

        seeder.run(new DefaultApplicationArguments());

        verify(users).save(legacyCoordinator);
        assertThat(legacyCoordinator.getEmail()).isEqualTo("maintenance.coordinator@classfix.local");
        assertThat(legacyCoordinator.getPasswordHash()).isEqualTo("existing-password-hash");
        assertThat(legacyCoordinator.isMaintenanceCoordinator()).isTrue();
    }
}
