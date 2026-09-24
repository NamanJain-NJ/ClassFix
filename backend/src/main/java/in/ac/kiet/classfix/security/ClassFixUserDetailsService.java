package in.ac.kiet.classfix.security;

import in.ac.kiet.classfix.repository.UserRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class ClassFixUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public ClassFixUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        String email = username == null ? "" : username.trim();
        return userRepository
                .findByEmailIgnoreCase(email)
                .map(ClassFixUserPrincipal::from)
                .orElseThrow(() -> new UsernameNotFoundException("not found"));
    }
}
