CREATE TABLE IF NOT EXISTS miniapp_accounts (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  openid VARCHAR(80) NOT NULL UNIQUE,
  user_info LONGTEXT NOT NULL,
  user_storage LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS device_bindings (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  device_id VARCHAR(80) NOT NULL UNIQUE,
  account_id BIGINT NOT NULL,
  guard_id BIGINT NOT NULL,
  slots_json LONGTEXT NOT NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_device_account (account_id),
  CONSTRAINT fk_device_account FOREIGN KEY (account_id) REFERENCES miniapp_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS device_event_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  event_id VARCHAR(128) NOT NULL UNIQUE,
  device_id VARCHAR(80) NOT NULL,
  msg_type VARCHAR(80) NOT NULL,
  topic VARCHAR(255) NOT NULL DEFAULT '',
  payload LONGTEXT NOT NULL,
  event_time BIGINT NOT NULL,
  processed TINYINT(1) NOT NULL DEFAULT 0,
  error_message VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  INDEX idx_device_created (device_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS family_invitations (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  token VARCHAR(64) NOT NULL UNIQUE,
  owner_account_id BIGINT NOT NULL,
  device_id VARCHAR(80) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_family_invite_owner (owner_account_id),
  CONSTRAINT fk_family_invite_owner FOREIGN KEY (owner_account_id) REFERENCES miniapp_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS family_members (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  owner_account_id BIGINT NOT NULL,
  member_account_id BIGINT NOT NULL,
  device_id VARCHAR(80) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_family_device_member (device_id, member_account_id),
  INDEX idx_family_owner_device (owner_account_id, device_id),
  CONSTRAINT fk_family_owner FOREIGN KEY (owner_account_id) REFERENCES miniapp_accounts(id),
  CONSTRAINT fk_family_member FOREIGN KEY (member_account_id) REFERENCES miniapp_accounts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notification_dispatch_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  account_id BIGINT NOT NULL,
  kind VARCHAR(32) NOT NULL,
  dedupe_key VARCHAR(160) NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_notice_dispatch (account_id, kind, dedupe_key),
  INDEX idx_notice_account_sent (account_id, sent_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;