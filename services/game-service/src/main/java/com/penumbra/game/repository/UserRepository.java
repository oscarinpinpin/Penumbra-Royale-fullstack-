package com.penumbra.game.repository;

import com.penumbra.game.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

/** Patrón Repository (Spring Data JPA) para cuentas de usuario. */
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsernameIgnoreCase(String username);
    boolean existsByUsernameIgnoreCase(String username);
}
