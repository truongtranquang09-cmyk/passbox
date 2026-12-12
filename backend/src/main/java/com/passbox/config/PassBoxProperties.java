package com.passbox.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "passbox")
public class PassBoxProperties {

    private Jwt jwt = new Jwt();
    private Webhook webhook = new Webhook();
    private Timer timer = new Timer();
    private Wallet wallet = new Wallet();
    private Dev dev = new Dev();
    private Minio minio = new Minio();

    public Jwt getJwt() {
        return jwt;
    }

    public void setJwt(Jwt jwt) {
        this.jwt = jwt;
    }

    public Webhook getWebhook() {
        return webhook;
    }

    public void setWebhook(Webhook webhook) {
        this.webhook = webhook;
    }

    public Timer getTimer() {
        return timer;
    }

    public void setTimer(Timer timer) {
        this.timer = timer;
    }

    public Wallet getWallet() {
        return wallet;
    }

    public void setWallet(Wallet wallet) {
        this.wallet = wallet;
    }

    public Dev getDev() {
        return dev;
    }

    public void setDev(Dev dev) {
        this.dev = dev;
    }

    public Minio getMinio() {
        return minio;
    }

    public void setMinio(Minio minio) {
        this.minio = minio;
    }

    public static class Jwt {
        private String secret;
        private long accessExpirationSeconds = 900;
        private long refreshExpirationSeconds = 604800;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public long getAccessExpirationSeconds() {
            return accessExpirationSeconds;
        }

        public void setAccessExpirationSeconds(long accessExpirationSeconds) {
            this.accessExpirationSeconds = accessExpirationSeconds;
        }

        public long getRefreshExpirationSeconds() {
            return refreshExpirationSeconds;
        }

        public void setRefreshExpirationSeconds(long refreshExpirationSeconds) {
            this.refreshExpirationSeconds = refreshExpirationSeconds;
        }
    }

    public static class Webhook {
        private String secret;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }
    }

    public static class Timer {
        private boolean enabled = true;
        private long scanIntervalMs = 60000;

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public long getScanIntervalMs() {
            return scanIntervalMs;
        }

        public void setScanIntervalMs(long scanIntervalMs) {
            this.scanIntervalMs = scanIntervalMs;
        }
    }

    public static class Wallet {
        private long dailyTopupLimitVnd = 50_000_000L;
        private long dailyWithdrawLimitVnd = 50_000_000L;

        public long getDailyTopupLimitVnd() {
            return dailyTopupLimitVnd;
        }

        public void setDailyTopupLimitVnd(long dailyTopupLimitVnd) {
            this.dailyTopupLimitVnd = dailyTopupLimitVnd;
        }

        public long getDailyWithdrawLimitVnd() {
            return dailyWithdrawLimitVnd;
        }

        public void setDailyWithdrawLimitVnd(long dailyWithdrawLimitVnd) {
            this.dailyWithdrawLimitVnd = dailyWithdrawLimitVnd;
        }
    }

    public static class Dev {
        private boolean fixSeedPasswords = true;

        public boolean isFixSeedPasswords() {
            return fixSeedPasswords;
        }

        public void setFixSeedPasswords(boolean fixSeedPasswords) {
            this.fixSeedPasswords = fixSeedPasswords;
        }
    }

    public static class Minio {
        private String endpoint;
        private String bucket;
        private String accessKey;
        private String secretKey;

        public String getEndpoint() {
            return endpoint;
        }

        public void setEndpoint(String endpoint) {
            this.endpoint = endpoint;
        }

        public String getBucket() {
            return bucket;
        }

        public void setBucket(String bucket) {
            this.bucket = bucket;
        }

        public String getAccessKey() {
            return accessKey;
        }

        public void setAccessKey(String accessKey) {
            this.accessKey = accessKey;
        }

        public String getSecretKey() {
            return secretKey;
        }

        public void setSecretKey(String secretKey) {
            this.secretKey = secretKey;
        }
    }
}
