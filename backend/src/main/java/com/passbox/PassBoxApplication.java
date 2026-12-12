package com.passbox;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PassBoxApplication {

    public static void main(String[] args) {
        SpringApplication.run(PassBoxApplication.class, args);
    }
}
