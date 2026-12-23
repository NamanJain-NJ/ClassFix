package in.ac.kiet.classfix.security;

import in.ac.kiet.classfix.domain.User;
import in.ac.kiet.classfix.domain.UserRole;
import in.ac.kiet.classfix.domain.UserStatus;
import java.io.Serial;
import java.io.Serializable;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

public final class ClassFixUserPrincipal implements UserDetails, Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    private final Long id;
    private final String email;
    private final String passwordHash;
    private final String displayName;
    private final UserRole role;
    private final boolean enabled;
    private final boolean maintenanceCoordinator;

    private ClassFixUserPrincipal(
            Long id, String email, String passwordHash, String displayName, UserRole role,
            boolean enabled, boolean maintenanceCoordinator) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
        this.role = role;
        this.enabled = enabled;
        this.maintenanceCoordinator = maintenanceCoordinator;
    }

    public static ClassFixUserPrincipal from(User user) {
        return new ClassFixUserPrincipal(
                user.getId(),
                user.getEmail(),
                user.getPasswordHash(),
                user.getDisplayName(),
                user.getRole(),
                user.getStatus() == UserStatus.ACTIVE,
                user.canDispatchMaintenance());
    }

    public Long getId() {
        return id;
    }

    public String getDisplayName() {
        return displayName;
    }

    public UserRole getRole() {
        return role;
    }

    public boolean isMaintenanceCoordinator() {
        return maintenanceCoordinator;
    }

    public boolean canManageCampus() {
        return role == UserRole.ADMIN || maintenanceCoordinator;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        SimpleGrantedAuthority roleAuthority = new SimpleGrantedAuthority("ROLE_" + role.name());
        if (maintenanceCoordinator) {
            return List.of(roleAuthority, new SimpleGrantedAuthority("ROLE_MAINTENANCE_COORDINATOR"));
        }
        return List.of(roleAuthority);
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }

    @Override
    public String toString() {
        return "ClassFixUserPrincipal{id=" + id + ", role=" + role + "}";
    }
}
