package in.ac.kiet.classfix.repository;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByRole(UserRole role);

    List<User> findByRoleOrderByDisplayNameAsc(UserRole role);

    List<User> findByRoleAndStatus(UserRole role, UserStatus status);

    boolean existsByRoleAndStatusAndMaintenanceCoordinatorTrue(UserRole role, UserStatus status);
}
