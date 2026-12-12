package com.passbox.security;

import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.User;
import com.passbox.repository.UserRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Component
public class DevSeedPasswordInitializer implements ApplicationRunner {

    private static final String DEMO_HASH_PREFIX = "$2a$10$demoHashPassBox";
    private static final String DEFAULT_DEMO_PASSWORD = "PassBox@2026";

    private final PassBoxProperties properties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DevSeedPasswordInitializer(
        PassBoxProperties properties,
        UserRepository userRepository,
        PasswordEncoder passwordEncoder
    ) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.getDev().isFixSeedPasswords()) {
            return;
        }
        List<User> allUsers = userRepository.findAll();
        String realHash = null;
        for (User user : allUsers) {
            if (user.getPasswordHash() != null && user.getPasswordHash().startsWith(DEMO_HASH_PREFIX)) {
                if (realHash == null) {
                    realHash = passwordEncoder.encode(DEFAULT_DEMO_PASSWORD);
                }
                user.setPasswordHash(realHash);
                userRepository.save(user);
            }
        }
    }
}
