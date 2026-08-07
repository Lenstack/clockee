# Clockee — Database Design Document

> **Generated from all migration files across 16 microservices.**
> Fecha: 2026-07-28 | Última actualización: 2026-08-06 | Total de tablas: ~136 (124 únicas) | Total de migraciones: 22

---

## Table of Contents

1. [Microservice: authentication](#1-authentication)
2. [Microservice: organizations](#2-organizations)
3. [Microservice: customers](#3-customers)
4. [Microservice: scheduling](#4-scheduling)
5. [Microservice: payments](#5-payments)
6. [Microservice: subscriptions](#6-subscriptions)
7. [Microservice: agents](#7-agents)
8. [Microservice: messaging](#8-messaging)
9. [Microservice: notifications](#9-notifications)
10. [Microservice: integrations](#10-integrations)
11. [Microservice: usage](#11-usage)
12. [Cross-service Relationships](#12-cross-service-relationships)
13. [Architecture Patterns](#13-architecture-patterns)
14. [Microservice: clinical](#14-clinical)
15. [Microservice: compliance](#15-compliance)
16. [Microservice: fiscal](#16-fiscal)
17. [Microservice: imaging](#17-imaging)
18. [Microservice: inventory](#18-inventory)

---

## 1. Authentication

**Service**: `server/authentication/` | **Migration**: `1_authentication.up.sql` (v002)

### Enums

| Enum Name | Values |
|-----------|--------|
| `auth_user_role` | `user`, `admin`, `super_admin` |
| `auth_provider` | `credentials`, `google`, `github`, `microsoft`, `apple`, `facebook`, `twitter`, `linkedin`, `custom` |
| `device_type` | `desktop`, `mobile`, `tablet`, `unknown` |
| `token_type` | `access`, `refresh` |

### Tables

#### `users`
Core auth identity. No business data.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `email` | `VARCHAR(255)` | NOT NULL, CHECK email format |
| `email_verified` | `BOOLEAN` | NOT NULL, DEFAULT FALSE |
| `email_verified_at` | `TIMESTAMPTZ` | |
| `name` | `TEXT` | NOT NULL |
| `avatar_url` | `TEXT` | |
| `role` | `auth_user_role` | NOT NULL, DEFAULT 'user' |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT TRUE |
| `banned` | `BOOLEAN` | NOT NULL, DEFAULT FALSE |
| `ban_reason` | `TEXT` | |
| `ban_expires_at` | `TIMESTAMPTZ` | |
| `two_factor_enabled` | `BOOLEAN` | NOT NULL, DEFAULT FALSE |
| `locked_until` | `TIMESTAMPTZ` | |
| `failed_login_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `last_failed_login_at` | `TIMESTAMPTZ` | |
| `last_login_at` | `TIMESTAMPTZ` | |
| `login_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `timezone` | `TEXT` | NOT NULL DEFAULT 'UTC' |
| `locale` | `TEXT` | NOT NULL DEFAULT 'en' |
| `preferences` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: UNIQUE(email), UNIQUE(email) WHERE active, idx_role, idx_locked, idx_failed_logins, idx_email_trgm (GIN), idx_banned

#### `accounts`
OAuth accounts connected to users.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `provider` | `auth_provider` | NOT NULL |
| `provider_account_id` | `TEXT` | NOT NULL |
| `id_token` | `TEXT` | ENCRYPTED |
| `access_token` | `TEXT` | ENCRYPTED |
| `refresh_token` | `TEXT` | ENCRYPTED |
| `access_token_expires_at` | `TIMESTAMPTZ` | |
| `refresh_token_expires_at` | `TIMESTAMPTZ` | |
| `scope` | `TEXT` | |
| `password_hash` | `TEXT` | bcrypt, solo provider='credentials' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(provider, provider_account_id), CHECK(provider != 'credentials' OR password_hash IS NOT NULL)

#### `sessions`
OAuth 2.1 session store. JTIs only — raw tokens never persisted.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `access_token_jti` | `TEXT` | NOT NULL, UNIQUE |
| `refresh_token_hash` | `TEXT` | NOT NULL, UNIQUE |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `device_fingerprint` | `TEXT` | |
| `token_family` | `UUID` | FK → refresh_token_families(family_id) ON DELETE SET NULL |
| `active_organization_id` | `UUID` | |
| `access_token_expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `refresh_token_expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(access_token_jti), UNIQUE(refresh_token_hash), CHECK(refresh_token_expires_at > access_token_expires_at), CHECK(device_fingerprint length >= 32)

#### `refresh_token_families`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `family_id` | `UUID` | NOT NULL, UNIQUE |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `device_fingerprint` | `TEXT` | |
| `is_compromised` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `compromised_at` | `TIMESTAMPTZ` | |
| `last_rotation_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `rotation_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `token_hashes`
SHA-256 of each refresh token. Enables single-use enforcement.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `token_family` | `UUID` | NOT NULL, FK → refresh_token_families(family_id) ON DELETE CASCADE |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `token_hash` | `TEXT` | NOT NULL, UNIQUE |
| `used` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `used_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `revoked_tokens`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `jti` | `TEXT` | NOT NULL, UNIQUE |
| `user_id` | `UUID` | FK → users(id) ON DELETE CASCADE |
| `token_type` | `token_type` | NOT NULL |
| `revoked_by` | `UUID` | FK → users(id) ON DELETE SET NULL |
| `reason` | `TEXT` | |
| `revoked_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `pkce_challenges`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `code_challenge` | `TEXT` | NOT NULL, UNIQUE |
| `code_challenge_method` | `TEXT` | NOT NULL DEFAULT 'S256', CHECK = 'S256' |
| `code_verifier` | `TEXT` | NOT NULL |
| `user_id` | `UUID` | FK → users(id) ON DELETE CASCADE |
| `client_id` | `TEXT` | |
| `redirect_uri` | `TEXT` | NOT NULL |
| `scope` | `TEXT` | |
| `state` | `TEXT` | NOT NULL |
| `nonce` | `TEXT` | |
| `used` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `used_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `password_resets`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `token_hash` | `TEXT` | NOT NULL, UNIQUE |
| `ip_address` | `INET` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `used_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `two_factor`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE, UNIQUE |
| `secret` | `TEXT` | NOT NULL (ENCRYPTED TOTP base32) |
| `backup_codes` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `backup_codes_used` | `BOOLEAN[]` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `verifications`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `identifier` | `TEXT` | NOT NULL |
| `value` | `TEXT` | NOT NULL |
| `type` | `TEXT` | NOT NULL DEFAULT 'email_verification', CHECK IN (email_verification, phone_verification, magic_link, email_change, phone_change) |
| `attempts` | `INT` | NOT NULL DEFAULT 0, CHECK BETWEEN 0 AND 10 |
| `verified_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `trusted_devices`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `device_fingerprint` | `TEXT` | NOT NULL |
| `device_name` | `TEXT` | |
| `device_type` | `device_type` | NOT NULL DEFAULT 'unknown' |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `is_trusted` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `trust_expires_at` | `TIMESTAMPTZ` | |
| `first_seen_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `last_seen_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(user_id, device_fingerprint)

#### `login_attempts`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `email` | `TEXT` | NOT NULL |
| `ip_address` | `INET` | NOT NULL |
| `user_agent` | `TEXT` | |
| `device_fingerprint` | `TEXT` | |
| `success` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `failure_reason` | `TEXT` | CHECK IN (invalid_password, invalid_email, invalid_2fa, account_banned, account_locked, max_sessions, rate_limited, other) |
| `attempted_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `api_keys` (auth)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `owner_type` | `TEXT` | NOT NULL, CHECK IN (organization, user, service) |
| `owner_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `key_hash` | `TEXT` | NOT NULL, UNIQUE |
| `prefix` | `TEXT` | NOT NULL |
| `permissions` | `TEXT[]` | NOT NULL DEFAULT ARRAY['read'] |
| `last_used_at` | `TIMESTAMPTZ` | |
| `last_used_ip` | `INET` | |
| `expires_at` | `TIMESTAMPTZ` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_by` | `UUID` | FK → users(id) ON DELETE SET NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `security_events`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `user_id` | `UUID` | FK → users(id) ON DELETE SET NULL |
| `event_type` | `TEXT` | NOT NULL (30+ event types) |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `device_fingerprint` | `TEXT` | |
| `country` | `TEXT` | |
| `city` | `TEXT` | |
| `risk_score` | `SMALLINT` | NOT NULL DEFAULT 0, CHECK 0-100 |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `rate_limit_buckets`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `identifier` | `TEXT` | NOT NULL |
| `endpoint` | `TEXT` | NOT NULL |
| `request_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `window_start` | `TIMESTAMPTZ` | NOT NULL |
| `window_end` | `TIMESTAMPTZ` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraints**: UNIQUE(identifier, endpoint, window_start), CHECK(window_end > window_start)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `auth_set_updated_at()` | BEFORE UPDATE trigger on 10 tables |
| `auth_record_failed_login()` | Records failed login + progressive lockout |
| `auth_reset_failed_login()` | Resets lockout on successful auth |
| `auth_detect_token_reuse()` | OAuth 2.1 token reuse detection |
| `auth_check_rate_limit()` | Sliding-window rate limit check |
| `auth_cleanup_expired()` | Purges expired security data |
| `auth_log_user_security_changes()` | Logs 2FA/email/ban changes |
| `auth_log_password_change()` | Logs password changes |

### Views

| View | Description |
|------|-------------|
| `v_auth_security_dashboard` | Daily security events summary |
| `v_auth_high_risk` | Events with risk_score >= 70 |
| `v_auth_compromised_families` | Compromised token families |
| `v_auth_active_sessions` | Active sessions with device info |

---

## 2. Organizations

**Service**: `server/organizations/` | **Migration**: `1_organizations.up.sql` (v002)

### Enums

| Enum Name | Values |
|-----------|--------|
| `org_status` | `onboarding`, `trial`, `active`, `suspended`, `churned` |
| `org_plan` | `free`, `starter`, `growth`, `business`, `enterprise`, `white_label` |
| `member_role` | `owner`, `admin`, `manager`, `member`, `viewer` |
| `invitation_status` | `pending`, `accepted`, `declined`, `expired`, `cancelled` |

### Tables

#### `organizations`
Top-level multi-tenant entity. Each org is isolated by organization_id.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `name` | `TEXT` | NOT NULL |
| `slug` | `VARCHAR(255)` | NOT NULL, UNIQUE, CHECK slug format |
| `logo_url` | `TEXT` | |
| `cover_url` | `TEXT` | |
| `brand_color` | `TEXT` | NOT NULL DEFAULT '#6366F1' |
| `website` | `TEXT` | |
| `phone` | `TEXT` | |
| `email` | `TEXT` | |
| `address` | `JSONB` | |
| `social_links` | `JSONB` | NOT NULL DEFAULT '{}' |
| `timezone` | `TEXT` | NOT NULL DEFAULT 'UTC' |
| `locale` | `TEXT` | NOT NULL DEFAULT 'en' |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `plan` | `org_plan` | NOT NULL DEFAULT 'free' |
| `status` | `org_status` | NOT NULL DEFAULT 'onboarding' |
| `trial_ends_at` | `TIMESTAMPTZ` | |
| `owner_user_id` | `UUID` | NOT NULL |
| `parent_org_id` | `UUID` | FK → organizations(id) ON DELETE SET NULL |
| `white_label_domain` | `TEXT` | |
| `onboarding_completed` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `onboarding_step` | `SMALLINT` | NOT NULL DEFAULT 0 |
| `stripe_customer_id` | `TEXT` | |
| `stripe_account_id` | `TEXT` | |
| `settings` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `members`
Organization membership with RBAC.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL, FK → organizations(id) ON DELETE CASCADE |
| `user_id` | `UUID` | NOT NULL |
| `role` | `member_role` | NOT NULL |
| `permissions` | `JSONB` | NOT NULL DEFAULT '[]' |
| `invited_by` | `UUID` | |
| `joined_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, user_id)

#### `invitations`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL, FK → organizations(id) ON DELETE CASCADE |
| `inviter_id` | `UUID` | NOT NULL |
| `email` | `VARCHAR(255)` | NOT NULL, CHECK email format |
| `role` | `member_role` | NOT NULL |
| `status` | `invitation_status` | NOT NULL DEFAULT 'pending' |
| `token_hash` | `TEXT` | NOT NULL, UNIQUE |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `accepted_at` | `TIMESTAMPTZ` | |
| `declined_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `feature_flags`
Global platform feature flags.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `flag_key` | `TEXT` | NOT NULL, UNIQUE |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `is_enabled` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `rollout_percentage` | `SMALLINT` | NOT NULL DEFAULT 0, CHECK 0-100 |
| `rules` | `JSONB` | NOT NULL DEFAULT '{}' |
| `config` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `organization_feature_flags`
Per-organization flag overrides.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL, FK → organizations(id) ON DELETE CASCADE |
| `feature_flag_id` | `UUID` | NOT NULL, FK → feature_flags(id) ON DELETE CASCADE |
| `is_enabled` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `config_override` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, feature_flag_id)

#### `api_keys` (orgs)
Organization-scoped API keys.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL, FK → organizations(id) ON DELETE CASCADE |
| `name` | `TEXT` | NOT NULL |
| `key_hash` | `TEXT` | NOT NULL, UNIQUE |
| `prefix` | `TEXT` | NOT NULL |
| `permissions` | `TEXT[]` | NOT NULL DEFAULT ARRAY['read'] |
| `last_used_at` | `TIMESTAMPTZ` | |
| `last_used_ip` | `INET` | |
| `expires_at` | `TIMESTAMPTZ` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_by` | `UUID` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `webhooks`
Outbound webhook configuration.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL, FK → organizations(id) ON DELETE CASCADE |
| `url` | `TEXT` | NOT NULL |
| `event_types` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `secret_hash` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `retry_count` | `SMALLINT` | NOT NULL DEFAULT 3, CHECK 0-10 |
| `last_triggered_at` | `TIMESTAMPTZ` | |
| `success_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `failure_count` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `webhook_deliveries` (PARTITIONED BY RANGE (created_at))

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `webhook_id` | `UUID` | NOT NULL, FK → webhooks(id) ON DELETE CASCADE |
| `event_type` | `TEXT` | NOT NULL |
| `payload` | `JSONB` | NOT NULL |
| `response_code` | `SMALLINT` | |
| `response_body` | `TEXT` | |
| `attempts` | `SMALLINT` | NOT NULL DEFAULT 1, CHECK > 0 |
| `max_attempts` | `SMALLINT` | NOT NULL DEFAULT 3 |
| `next_retry_at` | `TIMESTAMPTZ` | |
| `delivered_at` | `TIMESTAMPTZ` | |
| `status` | `TEXT` | NOT NULL DEFAULT 'pending', CHECK IN (pending, success, failed, retrying) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**PK**: (id, created_at) | **Partition**: RANGE (created_at)

#### `audit_logs` (orgs — PARTITIONED BY RANGE)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `organization_id` | `UUID` | |
| `user_id` | `UUID` | |
| `action` | `TEXT` | NOT NULL, CHECK IN (create, update, delete, view, export, login, logout, invite, revoke) |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `old_data` | `JSONB` | |
| `new_data` | `JSONB` | |
| `changes` | `JSONB` | |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**PK**: (id, created_at) | **Partition**: RANGE (created_at)

### Seed Data: Feature Flags

| Key | Name | Enabled |
|-----|------|---------|
| `multi_location` | Multiple Locations | ✅ |
| `white_label` | White Label | ❌ |
| `api_access` | API Access | ✅ |
| `webhooks` | Webhooks | ✅ |
| `audit_log` | Audit Log | ✅ |
| `sso` | SSO | ❌ |
| `advanced_analytics` | Advanced Analytics | ✅ |
| `custom_branding` | Custom Branding | ✅ |

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `org_set_updated_at()` | BEFORE UPDATE trigger |
| `org_current_uid()` | Gets user UUID from transaction context |
| `org_is_privileged()` | Checks privileged role |
| `org_user_org_ids(p_user_id)` | **Anti-recursion** function for RLS |
| `org_current_user_role_in(p_org_id)` | Returns member role |
| `org_get_member_role()` | Public API for other services |
| `org_get_user_organizations()` | Returns all org IDs for a user |
| `org_expire_invitations()` | Expires pending invitations |
| `org_create_monthly_partitions()` | Creates monthly partition tables |

### Views

| View | Description |
|------|-------------|
| `v_org_members_summary` | Member count by role per org |
| `v_org_pending_invitations` | Pending invitations with org names |

---

## 3. Customers

**Service**: `server/customers/` | **Migrations**: `1_customers.up.sql` (v001), `2_customer_memberships.up.sql` (v002)

### Enums

| Enum Name | Values |
|-----------|--------|
| `customer_segment` | `new`, `returning`, `vip`, `at_risk`, `churned`, `prospect` |
| `customer_gender` | `male`, `female`, `non_binary`, `prefer_not_to_say`, `other` |
| `note_visibility` | `public`, `internal` |
| `opt_out_type` | `all`, `marketing`, `transactional`, `reminders`, `ai_messages` |
| `opt_out_channel` | `email`, `sms`, `whatsapp`, `push`, `in_app` |
| `referral_status` | `pending`, `completed`, `paid`, `void` |
| `loyalty_tx_type` | `earn`, `redeem`, `adjust`, `expire` |

### Tables

#### `customers`
Core CRM entity. One record per (organization, email). Multi-tenant.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL (FK → organizations) |
| `user_id` | `UUID` | (FK → auth.users) |
| `name` | `TEXT` | NOT NULL |
| `email` | `VARCHAR(255)` | NOT NULL, CHECK format |
| `phone` | `TEXT` | |
| `gender` | `customer_gender` | |
| `date_of_birth` | `DATE` | |
| `avatar_url` | `TEXT` | |
| `segment` | `customer_segment` | NOT NULL DEFAULT 'new' |
| `tags` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `is_blocked` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `block_reason` | `TEXT` | |
| `preferred_locale` | `TEXT` | NOT NULL DEFAULT 'en' |
| `preferred_timezone` | `TEXT` | |
| `source` | `TEXT` | |
| `referral_code` | `TEXT` | |
| `referred_by_id` | `UUID` | FK → customers(id) ON DELETE SET NULL |
| `stripe_customer_id` | `TEXT` | |
| `custom_fields` | `JSONB` | NOT NULL DEFAULT '{}' |
| `address` | `JSONB` | |
| `total_bookings` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `total_no_shows` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `total_cancellations` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `total_spent` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `loyalty_points` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `last_activity_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, email)

#### `customer_notes`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `created_by` | `UUID` | |
| `content` | `TEXT` | NOT NULL |
| `visibility` | `note_visibility` | NOT NULL DEFAULT 'internal' |
| `pinned` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `client_portal_tokens`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `token_hash` | `TEXT` | NOT NULL, UNIQUE |
| `permissions` | `TEXT[]` | NOT NULL DEFAULT ARRAY['view_bookings', 'cancel', 'reschedule'] |
| `ip_address` | `INET` | |
| `last_used_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `message_opt_outs`
GDPR / LGPD / TCPA compliance.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | FK → customers(id) ON DELETE SET NULL |
| `channel` | `opt_out_channel` | NOT NULL |
| `contact_value` | `TEXT` | NOT NULL |
| `opt_out_type` | `opt_out_type` | NOT NULL DEFAULT 'all' |
| `opted_out_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `opted_out_via` | `TEXT` | CHECK IN (stop_reply, settings, staff, api, import, unsubscribe_link) |
| `opted_in_at` | `TIMESTAMPTZ` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, channel, contact_value, opt_out_type)

#### `loyalty_ledger`
Append-only loyalty point ledger.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `reference_type` | `TEXT` | |
| `reference_id` | `UUID` | |
| `transaction_type` | `loyalty_tx_type` | NOT NULL |
| `points` | `INT` | NOT NULL (positive=earn, negative=redeem/expire) |
| `balance_after` | `INT` | NOT NULL, CHECK >= 0 |
| `description` | `TEXT` | |
| `expires_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `referrals`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `referrer_customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `referred_customer_id` | `UUID` | FK → customers(id) ON DELETE SET NULL |
| `referral_code` | `TEXT` | NOT NULL |
| `status` | `referral_status` | NOT NULL DEFAULT 'pending' |
| `reward_type` | `TEXT` | CHECK IN (fixed, percentage, credit, none) |
| `reward_value` | `NUMERIC(12,2)` | |
| `rewarded_at` | `TIMESTAMPTZ` | |
| `completed_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, referral_code)

#### `customer_tag_catalog`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `color` | `TEXT` | NOT NULL DEFAULT '#6b7280' |
| `description` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, name)

#### `customer_tag_assignments`
**PK**: (customer_id, tag_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `tag_id` | `UUID` | NOT NULL, FK → customer_tag_catalog(id) ON DELETE CASCADE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### v002: `customer_memberships`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `membership_id` | `UUID` | NOT NULL |
| `status` | `TEXT` | NOT NULL DEFAULT 'pending', CHECK IN (active, paused, cancelled, expired, pending) |
| `provider_subscription_id` | `TEXT` | |
| `provider_payment_method_id` | `TEXT` | |
| `current_period_start` | `TIMESTAMPTZ` | |
| `current_period_end` | `TIMESTAMPTZ` | |
| `trial_ends_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `cancel_reason` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, customer_id, membership_id)

#### v002: `customer_packages`
Prepaid session bundles.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL, FK → customers(id) ON DELETE CASCADE |
| `package_id` | `UUID` | NOT NULL |
| `payment_id` | `UUID` | |
| `status` | `TEXT` | NOT NULL DEFAULT 'active', CHECK IN (active, expired, cancelled, completed, paused, exhausted) |
| `sessions_total` | `INT` | |
| `sessions_used` | `INT` | NOT NULL DEFAULT 0, CHECK >= 0 |
| `purchased_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `expires_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

### Functions

| Function | Purpose |
|----------|---------|
| `cust_set_updated_at()` | BEFORE UPDATE trigger |
| `cust_refresh_segment()` | Recalculates segment based on bookings |
| `cust_record_loyalty()` | Atomic loyalty transaction |
| `cust_is_opted_out()` | Checks opt-out status |

### Views

| View | Description |
|------|-------------|
| `v_customers_overview` | Customer summary with derived fields |
| `v_customer_opt_outs` | Opt-outs with customer names |

---

## 4. Scheduling

**Service**: `server/scheduling/` | **Migrations**: `1_scheduling.up.sql`, `2_scheduling.up.sql`, `3_meeting_polls.up.sql`, `4_promo_codes.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `appointment_status` | `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`, `rescheduled`, `pending` |
| `booking_source` | `whatsapp`, `instagram`, `facebook_messenger`, `telegram`, `webchat`, `booking_page`, `api`, `staff_manual`, `import`, `pos`, `phone`, `walk_in`, `referral` |
| `booking_confirmation` | `instant`, `manual`, `conditional` |
| `location_type` | `physical`, `virtual`, `hybrid`, `mobile`, `phone`, `video`, `custom` |
| `resource_type` | `room`, `equipment`, `vehicle`, `seat`, `table`, `other` |
| `assignment_strategy` | `round_robin`, `least_busy`, `priority`, `random`, `skill_based` |
| `recurrence_freq` | `daily`, `weekly`, `biweekly`, `monthly`, `yearly` |
| `queue_status` | `waiting`, `called`, `serving`, `completed`, `cancelled`, `no_show` |

### Tables

#### `locations`
Physical or virtual service locations. Multi-tenant per org.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `slug` | `TEXT` | NOT NULL |
| `type` | `location_type` | NOT NULL DEFAULT 'physical' |
| `address` | `JSONB` | |
| `city` | `TEXT` | |
| `state` | `TEXT` | |
| `country` | `TEXT` | DEFAULT 'US' |
| `postal_code` | `TEXT` | |
| `lat` | `NUMERIC(10,7)` | |
| `lng` | `NUMERIC(10,7)` | |
| `timezone` | `TEXT` | NOT NULL DEFAULT 'UTC' |
| `phone` | `TEXT` | |
| `email` | `TEXT` | |
| `image_urls` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_primary` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `max_concurrent_bookings` | `INT` | CHECK (> 0) |
| `booking_instructions` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(organization_id, slug), EXCLUDE USING btree (organization_id, is_primary) WHERE (is_primary = TRUE AND deleted_at IS NULL)

**Indexes**: idx_locations_org, idx_locations_active, idx_locations_primary, idx_locations_geo (GIST)

#### `service_categories`
Service grouping categories.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `slug` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `color` | `TEXT` | NOT NULL DEFAULT '#6366F1' |
| `icon` | `TEXT` | |
| `image_url` | `TEXT` | |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, slug)

#### `services`
Bookable services with pricing, duration, buffers, and booking rules.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `category_id` | `UUID` | FK → service_categories(id) ON DELETE SET NULL |
| `name` | `TEXT` | NOT NULL |
| `slug` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `duration` | `INT` | NOT NULL, CHECK (> 0), minutes |
| `buffer_before` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `buffer_after` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `price` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `is_free` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `deposit_required` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `deposit_type` | `TEXT` | CHECK IN ('fixed', 'percentage') |
| `deposit_amount` | `NUMERIC(12,2)` | DEFAULT 0 |
| `deposit_percentage` | `NUMERIC(5,2)` | |
| `max_attendees` | `INT` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `is_group` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_virtual` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_public` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `confirmation_type` | `booking_confirmation` | NOT NULL DEFAULT 'instant' |
| `max_advance_booking_days` | `INT` | NOT NULL DEFAULT 60, CHECK (> 0) |
| `min_booking_notice_hours` | `INT` | NOT NULL DEFAULT 1, CHECK (>= 0) |
| `max_bookings_per_day` | `INT` | CHECK (> 0) |
| `location_type` | `location_type` | |
| `video_provider` | `TEXT` | |
| `color` | `TEXT` | NOT NULL DEFAULT '#10b981' |
| `image_url` | `TEXT` | |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `tags` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, slug)
**Indexes**: GIN on tags, GIN on to_tsvector(name || COALESCE(description, ''))

#### `resources`
Rooms, equipment, vehicles, or other bookable resources.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `type` | `resource_type` | NOT NULL DEFAULT 'room' |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `capacity` | `INT` | CHECK (> 0) |
| `color` | `TEXT` | NOT NULL DEFAULT '#94A3B8' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `staff`
Service providers with availability, booking, and rotation support.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `user_id` | `UUID` | NOT NULL (FK → auth.users) |
| `primary_location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `display_name` | `TEXT` | NOT NULL |
| `title` | `TEXT` | |
| `bio` | `TEXT` | |
| `avatar_url` | `TEXT` | |
| `email` | `TEXT` | |
| `phone` | `TEXT` | |
| `color` | `TEXT` | NOT NULL DEFAULT '#3b82f6' |
| `specializations` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `booking_url_slug` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_bookable` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `booking_priority` | `INT` | NOT NULL DEFAULT 0 |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `rotation_order` | `SERIAL` | |
| `commission_rate` | `NUMERIC(5,4)` | CHECK (BETWEEN 0 AND 1) |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(organization_id, user_id), UNIQUE(organization_id, booking_url_slug)

#### `staff_locations`
Many-to-many staff ↔ locations.
**PK**: (staff_id, location_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `location_id` | `UUID` | NOT NULL, FK → locations(id) ON DELETE CASCADE |
| `is_primary` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `service_staff`
Many-to-many services ↔ staff with optional price override.
**PK**: (service_id, staff_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `price` | `NUMERIC(12,2)` | Price override |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `service_locations`
Many-to-many services ↔ locations.
**PK**: (service_id, location_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `location_id` | `UUID` | NOT NULL, FK → locations(id) ON DELETE CASCADE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `service_resources`
Many-to-many services ↔ resources with required quantity.
**PK**: (service_id, resource_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `resource_id` | `UUID` | NOT NULL, FK → resources(id) ON DELETE CASCADE |
| `quantity` | `INT` | NOT NULL DEFAULT 1 |
| `is_required` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `staff_pools`
Staff assignment pools with strategy configuration.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `assignment_strategy` | `assignment_strategy` | NOT NULL |
| `max_bookings_per_staff` | `INT` | CHECK (> 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `staff_pool_members`
Many-to-many pools ↔ staff with priority and skills.
**PK**: (pool_id, staff_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `pool_id` | `UUID` | NOT NULL, FK → staff_pools(id) ON DELETE CASCADE |
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `skills` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `staff_assignment_state`
Tracks last assigned staff per pool for round-robin continuity.
**PK**: (pool_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `pool_id` | `UUID` | PK, FK → staff_pools(id) ON DELETE CASCADE |
| `last_assigned_staff_id` | `UUID` | FK → staff(id) ON DELETE SET NULL |
| `last_assigned_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `availabilities`
Weekly recurring availability slots per staff member.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `day_of_week` | `SMALLINT` | NOT NULL, CHECK (BETWEEN 0 AND 6) |
| `start_time` | `TIME` | NOT NULL |
| `end_time` | `TIME` | NOT NULL |
| `is_available` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(staff_id, day_of_week, start_time, end_time), CHECK(end_time > start_time), EXCLUDE USING gist (staff_id, day_of_week, tsrange(...) WITH &&) WHERE (deleted_at IS NULL AND is_available = TRUE)

#### `availability_exceptions`
Date-specific override for staff availability (vacations, holidays, overtime).

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `date` | `DATE` | NOT NULL |
| `start_time` | `TIME` | |
| `end_time` | `TIME` | |
| `is_available` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `reason` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(staff_id, date, start_time, end_time), CHECK(is_available = FALSE OR (start_time IS NOT NULL AND end_time IS NOT NULL AND end_time > start_time))

#### `booking_pages`
Public-facing scheduling pages with branding, access control, and booking rules.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `staff_id` | `UUID` | FK → staff(id) ON DELETE CASCADE |
| `staff_pool_id` | `UUID` | FK → staff_pools(id) ON DELETE SET NULL |
| `service_id` | `UUID` | FK → services(id) ON DELETE SET NULL |
| `name` | `TEXT` | NOT NULL |
| `slug` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `welcome_message` | `TEXT` | |
| `thank_you_message` | `TEXT` | |
| `redirect_url` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_public` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `requires_login` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `password_hash` | `TEXT` | bcrypt if access-restricted |
| `min_days_ahead` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `max_days_ahead` | `INT` | NOT NULL DEFAULT 60, CHECK (> 0) |
| `buffer_minutes` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `show_remaining_spots` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `hide_staff` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `custom_branding` | `JSONB` | NOT NULL DEFAULT '{}' |
| `embed_settings` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(organization_id, slug), CHECK(max_days_ahead > min_days_ahead)

#### `booking_page_services`
Service selection per booking page.
**PK**: (booking_page_id, service_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `booking_page_id` | `UUID` | NOT NULL, FK → booking_pages(id) ON DELETE CASCADE |
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `booking_page_staff`
Staff selection per booking page.
**PK**: (booking_page_id, staff_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `booking_page_id` | `UUID` | NOT NULL, FK → booking_pages(id) ON DELETE CASCADE |
| `staff_id` | `UUID` | NOT NULL, FK → staff(id) ON DELETE CASCADE |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `appointments`
Core booking entity. Links customers, services, staff, and locations with timing, pricing, and lifecycle.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `booking_page_id` | `UUID` | FK → booking_pages(id) ON DELETE SET NULL |
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE RESTRICT |
| `staff_id` | `UUID` | FK → staff(id) ON DELETE SET NULL |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `customer_id` | `UUID` | NOT NULL (FK → customers service) |
| `resource_id` | `UUID` | FK → resources(id) ON DELETE SET NULL |
| `start_time` | `TIMESTAMPTZ` | NOT NULL |
| `end_time` | `TIMESTAMPTZ` | NOT NULL |
| `timezone` | `TEXT` | NOT NULL |
| `duration_minutes` | `INT` | NOT NULL, CHECK (> 0) |
| `location_info` | `TEXT` | |
| `location_type` | `location_type` | |
| `meeting_url` | `TEXT` | |
| `video_provider` | `TEXT` | |
| `video_meeting_id` | `TEXT` | |
| `status` | `appointment_status` | NOT NULL DEFAULT 'scheduled' |
| `source` | `booking_source` | NOT NULL DEFAULT 'booking_page' |
| `confirmation_code` | `TEXT` | UNIQUE |
| `price` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `deposit_paid` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `payment_status` | `TEXT` | NOT NULL DEFAULT 'pending' |
| `recurrence_rule` | `TEXT` | |
| `recurrence_parent_id` | `UUID` | FK → appointments(id) ON DELETE SET NULL |
| `waitlist_position` | `INT` | |
| `confirmed_at` | `TIMESTAMPTZ` | |
| `checked_in_at` | `TIMESTAMPTZ` | |
| `completed_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `no_show_at` | `TIMESTAMPTZ` | |
| `cancellation_reason` | `TEXT` | |
| `cancelled_by` | `UUID` | FK → auth.users |
| `notes` | `TEXT` | |
| `internal_notes` | `TEXT` | |
| `custom_fields` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: CHECK(end_time > start_time)
**Indexes**: BRIN on start_time, GIN on custom_fields (JSONB path ops)

#### `appointment_resources`
Multi-resource allocation per appointment.
**PK**: (appointment_id, resource_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `appointment_id` | `UUID` | NOT NULL, FK → appointments(id) ON DELETE CASCADE |
| `resource_id` | `UUID` | NOT NULL, FK → resources(id) ON DELETE RESTRICT |
| `quantity` | `INT` | NOT NULL DEFAULT 1 |

#### `appointment_history`
Immutable audit trail for appointment lifecycle events.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `appointment_id` | `UUID` | NOT NULL, FK → appointments(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `action` | `TEXT` | NOT NULL, CHECK IN ('created', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'no_show', 'updated', 'checked_in') |
| `performed_by` | `UUID` | FK → auth.users |
| `previous_start_time` | `TIMESTAMPTZ` | |
| `previous_end_time` | `TIMESTAMPTZ` | |
| `previous_staff_id` | `UUID` | |
| `reason` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `group_appointments`
Group class or multi-attendee appointment settings.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `appointment_id` | `UUID` | NOT NULL, UNIQUE, FK → appointments(id) ON DELETE CASCADE |
| `max_attendees` | `INT` | NOT NULL, CHECK (> 0) |
| `current_attendees` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `allow_waitlist` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `waitlist_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: CHECK(current_attendees <= max_attendees OR allow_waitlist = TRUE)

#### `appointment_attendees`
Individual attendees for group appointments.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `appointment_id` | `UUID` | NOT NULL, FK → appointments(id) ON DELETE CASCADE |
| `customer_id` | `UUID` | NOT NULL (FK → customers service) |
| `status` | `TEXT` | NOT NULL DEFAULT 'confirmed', CHECK IN ('confirmed', 'cancelled', 'waitlist', 'no_show') |
| `checked_in` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `checked_in_at` | `TIMESTAMPTZ` | |
| `seat_number` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(appointment_id, customer_id)

#### `recurring_patterns`
Recurring appointment configuration.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `appointment_id` | `UUID` | NOT NULL, FK → appointments(id) ON DELETE CASCADE |
| `frequency` | `recurrence_freq` | NOT NULL |
| `interval` | `INT` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `days_of_week` | `SMALLINT[]` | |
| `day_of_month` | `SMALLINT` | CHECK (BETWEEN 1 AND 31) |
| `end_type` | `TEXT` | CHECK IN ('date', 'count', 'never') |
| `end_date` | `DATE` | |
| `occurrence_count` | `INT` | CHECK (> 0) |
| `occurrences_created` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `waitlist_entries`
Customer waitlist for fully booked services.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL (FK → customers service) |
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `location_id` | `UUID` | FK → locations(id) ON DELETE SET NULL |
| `staff_id` | `UUID` | FK → staff(id) ON DELETE SET NULL |
| `preferred_date` | `DATE` | |
| `preferred_time_start` | `TIME` | |
| `preferred_time_end` | `TIME` | |
| `position` | `INT` | |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `notified` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `notified_at` | `TIMESTAMPTZ` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL |
| `booked_appointment_id` | `UUID` | FK → appointments(id) ON DELETE SET NULL |
| `notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `queue_entries`
Walk-in virtual queue management.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `location_id` | `UUID` | FK → locations(id) |
| `service_id` | `UUID` | FK → services(id) |
| `staff_id` | `UUID` | FK → staff(id) |
| `customer_id` | `UUID` | Optional (walk-in may not be in CRM) |
| `customer_name` | `TEXT` | |
| `customer_phone` | `TEXT` | |
| `status` | `queue_status` | NOT NULL DEFAULT 'waiting' |
| `position` | `INT` | NOT NULL |
| `estimated_wait_minutes` | `INT` | |
| `check_in_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `called_at` | `TIMESTAMPTZ` | |
| `serving_started_at` | `TIMESTAMPTZ` | |
| `completed_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### Migration 002: `business_rules`
Automation rules for booking policies.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `type` | `TEXT` | NOT NULL |
| `conditions` | `JSONB` | NOT NULL DEFAULT '{}' |
| `actions` | `JSONB` | NOT NULL DEFAULT '{}' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### Migration 002: `forms`
Custom intake / checkout forms with JSONB field definitions.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `fields` | `JSONB` | NOT NULL DEFAULT '[]' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### Migration 002: `form_assignments`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `form_id` | `UUID` | NOT NULL, FK → forms(id) ON DELETE CASCADE |
| `service_id` | `UUID` | FK → services(id) ON DELETE CASCADE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(form_id, service_id)

#### Migration 002: `form_submissions`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `form_id` | `UUID` | NOT NULL, FK → forms(id) ON DELETE CASCADE |
| `appointment_id` | `UUID` | FK → appointments(id) ON DELETE SET NULL |
| `customer_id` | `UUID` | |
| `responses` | `JSONB` | NOT NULL DEFAULT '{}' |
| `submitted_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### Migration 003: `meeting_polls`
Doodle-style meeting poll scheduling.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `status` | `TEXT` | NOT NULL DEFAULT 'open', CHECK IN ('open', 'finalized') |
| `created_by` | `UUID` | NOT NULL |
| `deadline` | `TIMESTAMPTZ` | |
| `duration_minutes` | `INT` | |
| `location` | `TEXT` | |
| `meeting_link` | `TEXT` | |
| `finalized_option_id` | `UUID` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### Migration 003: `meeting_poll_options`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `poll_id` | `UUID` | NOT NULL, FK → meeting_polls(id) ON DELETE CASCADE |
| `start_time` | `TIMESTAMPTZ` | NOT NULL |
| `end_time` | `TIMESTAMPTZ` | NOT NULL |
| `votes_count` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### Migration 003: `meeting_poll_participants`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `poll_id` | `UUID` | NOT NULL, FK → meeting_polls(id) ON DELETE CASCADE |
| `name` | `TEXT` | NOT NULL |
| `email` | `TEXT` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(poll_id, email)

#### Migration 003: `meeting_poll_votes`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `poll_id` | `UUID` | NOT NULL, FK → meeting_polls(id) ON DELETE CASCADE |
| `option_id` | `UUID` | NOT NULL, FK → meeting_poll_options(id) ON DELETE CASCADE |
| `participant_email` | `TEXT` | NOT NULL |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(option_id, participant_email)

#### Migration 004: `promo_codes` (scheduling)
Discount codes for booking services.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | |
| `code` | `TEXT` | NOT NULL |
| `type` | `TEXT` | NOT NULL, CHECK IN ('fixed', 'percentage') |
| `value` | `NUMERIC(12,2)` | NOT NULL, CHECK (> 0) |
| `currency` | `TEXT` | |
| `max_uses` | `INT` | CHECK (> 0) |
| `uses_count` | `INT` | NOT NULL DEFAULT 0 |
| `min_booking_value` | `NUMERIC(12,2)` | CHECK (> 0) |
| `applicable_services` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `starts_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, code)

#### Migration 004: `reviews`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `appointment_id` | `UUID` | FK → appointments(id) ON DELETE SET NULL |
| `customer_id` | `UUID` | NOT NULL |
| `staff_id` | `UUID` | FK → staff(id) ON DELETE SET NULL |
| `service_id` | `UUID` | FK → services(id) ON DELETE SET NULL |
| `rating` | `INT` | NOT NULL, CHECK (BETWEEN 1 AND 5) |
| `title` | `TEXT` | |
| `comment` | `TEXT` | |
| `is_public` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_verified` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `response` | `TEXT` | |
| `responded_at` | `TIMESTAMPTZ` | |
| `responded_by` | `UUID` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### Migration 004: `service_business_rules`
Junction table linking services to business rules.
**PK**: (service_id, business_rule_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `service_id` | `UUID` | NOT NULL, FK → services(id) ON DELETE CASCADE |
| `business_rule_id` | `UUID` | NOT NULL, FK → business_rules(id) ON DELETE CASCADE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `sched_set_updated_at()` | BEFORE UPDATE trigger on 15 scheduling tables |
| `sched_generate_confirmation_code()` | BEFORE INSERT on appointments — generates 8-char uppercase confirmation code |
| `sched_check_appointment_conflicts()` | BEFORE INSERT/UPDATE on appointments — prevents double-booking via overlap detection |
| `sched_log_appointment_history()` | AFTER INSERT/UPDATE on appointments — logs status changes and rescheduling to appointment_history |
| `sched_check_group_capacity()` | BEFORE INSERT on appointment_attendees — enforces group capacity limits |
| `sched_create_default_availability()` | AFTER INSERT on staff — creates Mon-Fri 9-5 default availability slots |
| `sched_assign_staff_round_robin(p_pool_id, p_start, p_end)` | Round-robin staff assignment respecting rotation order and existing appointments |

### Views

| View | Description |
|------|-------------|
| `v_upcoming_appointments` | Upcoming scheduled/confirmed appointments with service, staff, and location names |
| `v_available_slots` | Staff availability slots joined with locations for slot discovery |

---

## 5. Payments

**Service**: `server/payments/` | **Migration**: `1_payments.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `payment_status` | `pending`, `processing`, `authorized`, `captured`, `succeeded`, `failed`, `cancelled`, `refunded`, `partially_refunded`, `requires_action`, `disputed` |
| `payment_method_type` | `card`, `cash`, `bank_transfer`, `crypto`, `gift_card`, `loyalty_points`, `payment_link`, `terminal`, `apple_pay`, `google_pay`, `paypal`, `other` |
| `payment_type` | `full`, `deposit`, `fee`, `subscription`, `package`, `refund_reversal` |
| `refund_reason` | `duplicate`, `fraudulent`, `requested_by_customer`, `no_show`, `service_not_delivered`, `quality_issue`, `duplicate_charge`, `other` |
| `invoice_status` | `draft`, `sent`, `paid`, `overdue`, `void`, `refunded` |
| `discount_type` | `percentage`, `fixed`, `free` |
| `payout_status` | `pending`, `in_transit`, `paid`, `failed`, `cancelled` |
| `currency_code` | `USD`, `EUR`, `GBP`, `COP`, `MXN`, `BRL`, `ARS`, `CLP`, `PEN`, `CAD`, `AUD`, `JPY`, `CHF`, `INR` |

### Tables

#### `payment_methods`
Stored payment methods per customer or organization.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | FK → customers service (nullable for org-level) |
| `type` | `payment_method_type` | NOT NULL |
| `provider` | `TEXT` | NOT NULL DEFAULT 'stripe' |
| `provider_pm_id` | `TEXT` | e.g. Stripe pm_xxx |
| `brand` | `TEXT` | visa, mastercard, amex |
| `last_four` | `TEXT` | |
| `exp_month` | `SMALLINT` | CHECK (BETWEEN 1 AND 12) |
| `exp_year` | `SMALLINT` | CHECK (>= 2020) |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `orders`
POS / multi-item basket orders.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | |
| `location_id` | `UUID` | |
| `staff_id` | `UUID` | |
| `status` | `payment_status` | NOT NULL DEFAULT 'pending' |
| `subtotal` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `tax_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `tip_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `discount_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `total` | `NUMERIC(12,2)` | GENERATED ALWAYS AS (subtotal + tax_amount + tip_amount - discount_amount) STORED |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `source` | `TEXT` | NOT NULL DEFAULT 'api' |
| `note` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `order_items`
Line items within an order — references domain entities by ID only.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `order_id` | `UUID` | NOT NULL, FK → orders(id) ON DELETE CASCADE |
| `entity_type` | `TEXT` | |
| `entity_id` | `UUID` | |
| `description` | `TEXT` | NOT NULL |
| `quantity` | `NUMERIC(10,3)` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `unit_price` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `discount_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `tax_rate` | `NUMERIC(5,4)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `total` | `NUMERIC(12,2)` | GENERATED ALWAYS AS (quantity * unit_price - discount_amount) STORED |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `payments`
Core payment transactions with Stripe provider linkage.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `order_id` | `UUID` | FK → orders(id) ON DELETE SET NULL |
| `customer_id` | `UUID` | |
| `payment_method_id` | `UUID` | FK → payment_methods(id) ON DELETE SET NULL |
| `entity_type` | `TEXT` | |
| `entity_id` | `UUID` | |
| `provider` | `TEXT` | NOT NULL DEFAULT 'stripe' |
| `provider_payment_id` | `TEXT` | Stripe PaymentIntent ID |
| `provider_charge_id` | `TEXT` | |
| `provider_receipt_url` | `TEXT` | |
| `stripe_account_id` | `TEXT` | Connect account |
| `type` | `payment_method_type` | NOT NULL DEFAULT 'card' |
| `payment_type` | `payment_type` | NOT NULL DEFAULT 'full' |
| `status` | `payment_status` | NOT NULL |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `tip_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `refunded_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `application_fee_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `stripe_fee_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `failure_reason` | `TEXT` | |
| `error_code` | `TEXT` | |
| `error_message` | `TEXT` | |
| `captured_at` | `TIMESTAMPTZ` | |
| `refunded_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: CHECK(refunded_amount <= amount), UNIQUE(provider, provider_payment_id)

#### `refunds`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `payment_id` | `UUID` | NOT NULL, FK → payments(id) ON DELETE CASCADE |
| `provider_refund_id` | `TEXT` | |
| `amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (> 0) |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `reason` | `refund_reason` | |
| `description` | `TEXT` | |
| `status` | `TEXT` | NOT NULL DEFAULT 'pending', CHECK IN ('pending', 'succeeded', 'failed', 'cancelled') |
| `failure_reason` | `TEXT` | |
| `issued_by` | `UUID` | FK → auth.users |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `platform_transactions`
Fee split / Stripe Connect transfer ledger.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `payment_id` | `UUID` | FK → payments(id) ON DELETE SET NULL |
| `stripe_transfer_id` | `TEXT` | |
| `stripe_payout_id` | `TEXT` | |
| `gross_amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `platform_fee` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `stripe_fee` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `net_amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `transaction_type` | `TEXT` | NOT NULL, CHECK IN ('payment', 'refund', 'adjustment', 'payout') |
| `status` | `TEXT` | NOT NULL, CHECK IN ('pending', 'paid', 'failed', 'reversed', 'cancelled') |
| `transferred_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: CHECK(net_amount = gross_amount - platform_fee - stripe_fee)

#### `payouts`
Organization bank payouts.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `amount` | `NUMERIC(12,2)` | NOT NULL, CHECK (> 0) |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `status` | `payout_status` | NOT NULL DEFAULT 'pending' |
| `provider_payout_id` | `TEXT` | |
| `period_start` | `TIMESTAMPTZ` | NOT NULL |
| `period_end` | `TIMESTAMPTZ` | NOT NULL |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: CHECK(period_end > period_start)

#### `invoices`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `order_id` | `UUID` | FK → orders(id) ON DELETE SET NULL |
| `customer_id` | `UUID` | |
| `invoice_number` | `TEXT` | NOT NULL |
| `status` | `invoice_status` | NOT NULL DEFAULT 'draft' |
| `due_date` | `DATE` | |
| `subtotal` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `tax_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `total` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `notes` | `TEXT` | |
| `pdf_url` | `TEXT` | |
| `sent_at` | `TIMESTAMPTZ` | |
| `paid_at` | `TIMESTAMPTZ` | |
| `voided_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, invoice_number)

#### `gift_cards`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `code` | `TEXT` | NOT NULL |
| `initial_balance` | `NUMERIC(12,2)` | NOT NULL, CHECK (> 0) |
| `balance` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `currency` | `currency_code` | NOT NULL DEFAULT 'USD' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `expires_at` | `TIMESTAMPTZ` | |
| `purchased_by_customer_id` | `UUID` | |
| `redeemed_by_customer_id` | `UUID` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraints**: UNIQUE(organization_id, code), CHECK(balance <= initial_balance)

#### `promo_codes` (payments)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `code` | `TEXT` | NOT NULL |
| `discount_type` | `discount_type` | NOT NULL |
| `discount_value` | `NUMERIC(10,2)` | NOT NULL, CHECK (>= 0) |
| `max_uses` | `INT` | CHECK (> 0) |
| `used_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `max_uses_per_customer` | `INT` | NOT NULL DEFAULT 1 |
| `valid_from` | `TIMESTAMPTZ` | NOT NULL |
| `valid_until` | `TIMESTAMPTZ` | NOT NULL |
| `min_purchase_amount` | `NUMERIC(10,2)` | NOT NULL DEFAULT 0 |
| `applicable_entity_ids` | `UUID[]` | DEFAULT NULL |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `description` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(organization_id, code), CHECK(valid_until > valid_from), CHECK(discount_type != 'percentage' OR discount_value <= 100)

#### `promo_code_usage`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `promo_code_id` | `UUID` | NOT NULL, FK → promo_codes(id) ON DELETE CASCADE |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL |
| `original_amount` | `NUMERIC(10,2)` | NOT NULL, CHECK (>= 0) |
| `discount_amount` | `NUMERIC(10,2)` | NOT NULL, CHECK (>= 0) |
| `final_amount` | `NUMERIC(10,2)` | NOT NULL, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraints**: UNIQUE(promo_code_id, entity_type, entity_id), CHECK(final_amount = original_amount - discount_amount)

#### `stripe_events`
Idempotency store for Stripe webhook processing.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `stripe_event_id` | `TEXT` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL |
| `account_id` | `TEXT` | |
| `payload` | `JSONB` | NOT NULL |
| `processed` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `processed_at` | `TIMESTAMPTZ` | |
| `error_message` | `TEXT` | |
| `retry_count` | `SMALLINT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(stripe_event_id)

#### `business_rules` (payments)
Cancellation, no-show, reschedule, deposit, and late arrival policies.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `rule_type` | `TEXT` | NOT NULL, CHECK IN ('cancellation', 'no_show', 'reschedule', 'deposit', 'late_arrival') |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `hours_before` | `INT` | CHECK (>= 0) |
| `refund_type` | `TEXT` | CHECK IN ('full', 'partial', 'none', 'credit') |
| `refund_percentage` | `NUMERIC(5,2)` | CHECK (BETWEEN 0 AND 100) |
| `fee_amount` | `NUMERIC(10,2)` | CHECK (>= 0) |
| `conditions` | `JSONB` | NOT NULL DEFAULT '{}' |
| `actions` | `JSONB` | NOT NULL DEFAULT '{}' |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `pay_set_updated_at()` | BEFORE UPDATE trigger on 11 tables |
| `pay_validate_promo_code(p_org_id, p_code, p_amount, p_entity_id, p_customer_id)` | Atomic promo code validation with row-level locking and discount calculation |
| `pay_check_refund_total()` | BEFORE INSERT/UPDATE on refunds — validates total refunds don't exceed payment amount |
| `pay_revenue_summary(p_org_id, p_from, p_to)` | Aggregated revenue metrics (gross, net, fees, refunds, avg) for a date range |

### Views

| View | Description |
|------|-------------|
| `v_payments_revenue` | Daily revenue aggregation with gross, platform fees, stripe fees, net revenue per org |
| `v_stripe_events_pending` | Unprocessed Stripe webhook events ordered by creation time |

---

## 6. Subscriptions

**Service**: `server/subscriptions/` | **Migrations**: `1_subscriptions.up.sql`, `2_promo_codes.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `subscription_status` | `active`, `trialing`, `past_due`, `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused` |
| `billing_cycle` | `monthly`, `yearly`, `weekly`, `daily` |
| `package_type` | `sessions`, `time_based`, `unlimited` |
| `package_status` | `active`, `expired`, `cancelled`, `completed`, `paused`, `exhausted` |
| `membership_status` | `active`, `paused`, `cancelled`, `expired`, `pending` |
| `membership_benefit_type` | `unlimited_bookings`, `discounted_bookings`, `priority_booking`, `free_services`, `credits`, `custom` |

### Tables

#### `plans`
Billing plans/products mapped to Stripe.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `provider` | `TEXT` | NOT NULL DEFAULT 'stripe' |
| `provider_product_id` | `TEXT` | NOT NULL |
| `provider_price_id` | `TEXT` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `price` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `billing_cycle` | `billing_cycle` | NOT NULL DEFAULT 'monthly' |
| `interval_count` | `INT` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `free_trial_days` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_popular` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `sort_order` | `INT` | NOT NULL DEFAULT 0 |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(provider_price_id)

#### `plan_features`
Keyed feature limits per plan (int or boolean).
**PK**: (plan_id, feature_key)

| Column | Type | Constraints |
|--------|------|-------------|
| `plan_id` | `UUID` | NOT NULL, FK → plans(id) ON DELETE CASCADE |
| `feature_key` | `TEXT` | NOT NULL |
| `value_type` | `TEXT` | NOT NULL, CHECK IN ('int', 'boolean') |
| `int_value` | `INT` | |
| `bool_value` | `BOOLEAN` | |
| `is_hard_limit` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: CHECK((value_type = 'int' AND int_value IS NOT NULL AND bool_value IS NULL) OR (value_type = 'boolean' AND bool_value IS NOT NULL AND int_value IS NULL))

#### `subscriptions`
Organization → plan subscriptions with Stripe linkage.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL (FK → organizations) |
| `plan_id` | `UUID` | NOT NULL, FK → plans(id) ON DELETE RESTRICT |
| `provider` | `TEXT` | NOT NULL DEFAULT 'stripe' |
| `provider_subscription_id` | `TEXT` | NOT NULL |
| `provider_customer_id` | `TEXT` | NOT NULL |
| `provider_payment_method_id` | `TEXT` | |
| `status` | `subscription_status` | NOT NULL |
| `billing_cycle` | `billing_cycle` | NOT NULL DEFAULT 'monthly' |
| `period_start` | `TIMESTAMPTZ` | NOT NULL |
| `period_end` | `TIMESTAMPTZ` | NOT NULL |
| `cancel_at_period_end` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `canceled_at` | `TIMESTAMPTZ` | |
| `cancel_reason` | `TEXT` | |
| `trial_start` | `TIMESTAMPTZ` | |
| `trial_end` | `TIMESTAMPTZ` | |
| `seats` | `INT` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(provider, provider_subscription_id), CHECK(period_end > period_start), UNIQUE(organization_id) WHERE status IN ('active', 'trialing') AND deleted_at IS NULL

#### `subscription_events`
Idempotent webhook/event log.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `subscription_id` | `UUID` | NOT NULL, FK → subscriptions(id) ON DELETE CASCADE |
| `provider_event_id` | `TEXT` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL |
| `payload` | `JSONB` | NOT NULL |
| `processed` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `processed_at` | `TIMESTAMPTZ` | |
| `error_message` | `TEXT` | |
| `retry_count` | `SMALLINT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(provider_event_id)

#### `usage_metrics` (subscriptions)
Sliding-window usage counters per org, metric key, and billing period.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `metric_key` | `TEXT` | NOT NULL |
| `period_start` | `DATE` | NOT NULL |
| `period_end` | `DATE` | NOT NULL |
| `value` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `limit_value` | `INT` | Plan limit snapshot |
| `last_reset_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraints**: UNIQUE(organization_id, metric_key, period_start), CHECK(period_end >= period_start)

#### `packages`
Prepaid session bundle definitions.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `package_type` | `package_type` | NOT NULL |
| `total_sessions` | `INT` | CHECK (> 0) |
| `valid_days` | `INT` | CHECK (> 0) |
| `price` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `applicable_service_ids` | `UUID[]` | DEFAULT NULL |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `provider_product_id` | `TEXT` | |
| `provider_price_id` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: CHECK(package_type != 'sessions' OR total_sessions IS NOT NULL)

#### `customer_packages`
Purchased package instances per customer.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL (FK → customers service) |
| `package_id` | `UUID` | NOT NULL, FK → packages(id) ON DELETE RESTRICT |
| `payment_id` | `UUID` | |
| `status` | `package_status` | NOT NULL DEFAULT 'active' |
| `sessions_total` | `INT` | |
| `sessions_used` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `sessions_remaining` | `INT` | GENERATED ALWAYS AS (CASE WHEN sessions_total IS NOT NULL THEN sessions_total - sessions_used ELSE NULL END) STORED |
| `purchased_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `expires_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: CHECK(sessions_used <= sessions_total OR sessions_total IS NULL)

#### `package_usage`
Appointment-to-package redemption ledger.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `customer_package_id` | `UUID` | NOT NULL, FK → customer_packages(id) ON DELETE CASCADE |
| `entity_type` | `TEXT` | NOT NULL DEFAULT 'appointment' |
| `entity_id` | `UUID` | NOT NULL |
| `sessions_consumed` | `INT` | NOT NULL DEFAULT 1, CHECK (> 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(customer_package_id, entity_type, entity_id)

#### `memberships`
Recurring customer membership/product definitions.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `price` | `NUMERIC(12,2)` | NOT NULL, CHECK (>= 0) |
| `billing_cycle` | `billing_cycle` | NOT NULL DEFAULT 'monthly' |
| `currency` | `TEXT` | NOT NULL DEFAULT 'USD' |
| `trial_days` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `membership_benefits`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `membership_id` | `UUID` | NOT NULL, FK → memberships(id) ON DELETE CASCADE |
| `type` | `membership_benefit_type` | NOT NULL |
| `service_id` | `UUID` | NULL = all services |
| `discount_percentage` | `NUMERIC(5,2)` | CHECK (BETWEEN 0 AND 100) |
| `credits_per_period` | `INT` | CHECK (> 0) |
| `sessions_per_period` | `INT` | CHECK (> 0) |
| `description` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `customer_memberships`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | NOT NULL (FK → customers service) |
| `membership_id` | `UUID` | NOT NULL, FK → memberships(id) ON DELETE RESTRICT |
| `status` | `membership_status` | NOT NULL DEFAULT 'pending' |
| `provider_subscription_id` | `TEXT` | |
| `provider_payment_method_id` | `TEXT` | |
| `current_period_start` | `TIMESTAMPTZ` | |
| `current_period_end` | `TIMESTAMPTZ` | |
| `trial_ends_at` | `TIMESTAMPTZ` | |
| `cancelled_at` | `TIMESTAMPTZ` | |
| `cancel_reason` | `TEXT` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### Migration 002: `promo_codes` (subscriptions)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `code` | `TEXT` | NOT NULL |
| `type` | `TEXT` | NOT NULL, CHECK IN ('percentage', 'fixed_amount') |
| `value` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `currency` | `TEXT` | DEFAULT 'USD' |
| `max_uses` | `INT` | |
| `uses_count` | `INT` | NOT NULL DEFAULT 0 |
| `min_booking_value` | `NUMERIC(12,2)` | |
| `applicable_services` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `starts_at` | `TIMESTAMPTZ` | |
| `expires_at` | `TIMESTAMPTZ` | |
| `deleted_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Index**: UNIQUE(organization_id, code) WHERE deleted_at IS NULL

#### Migration 002: `promo_code_redemptions`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `promo_code_id` | `UUID` | NOT NULL, FK → promo_codes(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `appointment_id` | `UUID` | |
| `customer_id` | `UUID` | |
| `discount_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `subs_set_updated_at()` | BEFORE UPDATE trigger on 10 tables |
| `subs_increment_usage(p_org_id, p_metric_key, p_increment, p_period_start, p_period_end)` | Upserts and increments a usage metric value atomically |
| `subs_check_plan_limit(p_org_id, p_metric_key)` | Checks current usage vs plan limit, returns allowed/usage/limit/is_hard_limit |
| `subs_validate_transition()` | BEFORE UPDATE trigger preventing canceled → active/trialing transitions |
| `subs_check_package_balance()` | BEFORE INSERT trigger on package_usage — enforces balance, expiry, auto-completes exhausted packages |
| `subs_get_active_subscription(p_org_id)` | Returns current active/trialing subscription with plan name |

### Views

| View | Description |
|------|-------------|
| `v_subscription_overview` | Active/trialing subscriptions with plan name, billing cycle, period, and days until renewal |
| `v_usage_vs_limits` | Current period usage vs plan limits with utilization percentage per metric |
| `v_expiring_packages` | Active packages expiring within 14 days with days until expiry |

---

## 7. Agents

**Service**: `server/agents/` | **Migration**: `1_agents.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `agent_status` | `active`, `paused`, `training`, `error`, `archived` |
| `agent_type` | `booking`, `support`, `followup`, `reminder`, `upsell`, `review_request`, `onboarding`, `custom` |
| `ai_provider` | `openai`, `anthropic`, `google`, `mistral`, `cohere`, `custom` |
| `knowledge_source_type` | `text`, `url`, `file`, `faq`, `manual`, `database`, `api_endpoint` |
| `knowledge_source_status` | `uploaded`, `processing`, `ready`, `failed`, `outdated` |
| `fallback_condition` | `low_confidence`, `unknown_intent`, `multiple_intents`, `error`, `timeout`, `max_turns_exceeded`, `blocked_content` |
| `fallback_action` | `escalate`, `use_template`, `request_clarification`, `end_conversation`, `retry`, `transfer_to_agent` |

### Tables

#### `agents`
Authoritative configuration store for AI agents.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL DEFAULT 'Assistant' |
| `description` | `TEXT` | |
| `type` | `agent_type` | NOT NULL DEFAULT 'booking' |
| `status` | `agent_status` | NOT NULL DEFAULT 'active' |
| `platform` | `TEXT` | Channel binding (NULL = all) |
| `provider` | `ai_provider` | NOT NULL DEFAULT 'anthropic' |
| `model_name` | `TEXT` | NOT NULL DEFAULT 'claude-sonnet-4-5' |
| `api_key_encrypted` | `TEXT` | AES-256-GCM encrypted |
| `api_key_hint` | `TEXT` | Last 4 chars |
| `temperature` | `NUMERIC(3,2)` | NOT NULL DEFAULT 0.7, CHECK (BETWEEN 0 AND 2) |
| `max_tokens` | `INT` | NOT NULL DEFAULT 1000, CHECK (> 0) |
| `max_context_messages` | `INT` | NOT NULL DEFAULT 20, CHECK (> 0) |
| `system_prompt` | `TEXT` | NOT NULL DEFAULT '' |
| `greeting_message` | `TEXT` | |
| `fallback_message` | `TEXT` | |
| `out_of_scope_message` | `TEXT` | |
| `allowed_tool_names` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `primary_language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `additional_languages` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `auto_detect_language` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `allowed_service_ids` | `UUID[]` | NOT NULL DEFAULT '{}' |
| `allowed_location_ids` | `UUID[]` | NOT NULL DEFAULT '{}' |
| `timezone` | `TEXT` | NOT NULL DEFAULT 'UTC' |
| `handoff_enabled` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `handoff_after_turns` | `INT` | NOT NULL DEFAULT 5, CHECK (> 0) |
| `handoff_on_keywords` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_configured` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `version` | `INT` | NOT NULL DEFAULT 1 |
| `parent_version_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: GIN on allowed_tool_names

#### `agent_versions`
Immutable config snapshots per version for rollback and A/B testing.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `version` | `INT` | NOT NULL |
| `snapshot` | `JSONB` | NOT NULL |
| `changed_by` | `UUID` | FK → auth.users |
| `change_notes` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(agent_id, version)

#### `knowledge_sources`
Knowledge base entries for AI agents.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `type` | `knowledge_source_type` | NOT NULL DEFAULT 'text' |
| `language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `raw_content` | `TEXT` | |
| `source_url` | `TEXT` | |
| `storage_path` | `TEXT` | |
| `file_mime_type` | `TEXT` | |
| `file_size_bytes` | `BIGINT` | |
| `processed_at` | `TIMESTAMPTZ` | |
| `summary` | `TEXT` | |
| `key_details` | `JSONB` | NOT NULL DEFAULT '[]' |
| `token_estimate` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `embedding_model` | `TEXT` | |
| `vector_index_id` | `TEXT` | |
| `status` | `knowledge_source_status` | NOT NULL DEFAULT 'uploaded' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `refresh_interval_hours` | `INT` | |
| `last_refresh_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_knowledge_sources`
Many-to-many agent ↔ knowledge sources.
**PK**: (agent_id, knowledge_source_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `knowledge_source_id` | `UUID` | NOT NULL, FK → knowledge_sources(id) ON DELETE CASCADE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `attached_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `conversation_flows`
Deterministic script-based conversation flow definitions.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `trigger_intent` | `TEXT` | NOT NULL |
| `trigger_keywords` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `trigger_channels` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `steps` | `JSONB` | NOT NULL DEFAULT '[]' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `execution_count` | `BIGINT` | NOT NULL DEFAULT 0 |
| `last_executed_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_response_templates`
Canned/templated replies per intent.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `intent` | `TEXT` | NOT NULL |
| `language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `template` | `TEXT` | NOT NULL |
| `variables` | `JSONB` | NOT NULL DEFAULT '[]' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `use_count` | `BIGINT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_fallback_rules`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | FK → agents(id) ON DELETE CASCADE |
| `condition` | `fallback_condition` | NOT NULL |
| `threshold` | `NUMERIC(3,2)` | CHECK (BETWEEN 0 AND 1) |
| `action` | `fallback_action` | NOT NULL |
| `template_message` | `TEXT` | |
| `notify_staff` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `transfer_agent_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_training_data`
Human-corrected Q&A pairs for fine-tuning.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `conversation_id` | `UUID` | |
| `message_id` | `UUID` | |
| `user_input` | `TEXT` | NOT NULL |
| `ai_response` | `TEXT` | NOT NULL |
| `detected_intent` | `TEXT` | |
| `extracted_entities` | `JSONB` | |
| `feedback_rating` | `SMALLINT` | CHECK (BETWEEN 1 AND 5) |
| `feedback_comment` | `TEXT` | |
| `was_corrected` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `corrected_response` | `TEXT` | |
| `corrected_intent` | `TEXT` | |
| `corrected_by` | `UUID` | FK → auth.users |
| `was_escalated` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `resulted_in_booking` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `included_in_training` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `training_version` | `INT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_performance_metrics`
Daily aggregated metrics per agent.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `metric_date` | `DATE` | NOT NULL |
| `conversations_total` | `INT` | NOT NULL DEFAULT 0 |
| `conversations_resolved` | `INT` | NOT NULL DEFAULT 0 |
| `conversations_escalated` | `INT` | NOT NULL DEFAULT 0 |
| `conversations_converted` | `INT` | NOT NULL DEFAULT 0 |
| `messages_sent` | `INT` | NOT NULL DEFAULT 0 |
| `messages_received` | `INT` | NOT NULL DEFAULT 0 |
| `avg_turns_to_resolve` | `NUMERIC(5,2)` | |
| `avg_response_latency_ms` | `INT` | |
| `avg_confidence_score` | `NUMERIC(3,2)` | |
| `tokens_consumed` | `INT` | NOT NULL DEFAULT 0 |
| `revenue_attributed` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(agent_id, metric_date)

#### `agent_channel_routing`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `channel` | `TEXT` | NOT NULL |
| `integration_id` | `UUID` | |
| `channel_id` | `UUID` | |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, channel, integration_id, channel_id)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `agents_set_updated_at()` | BEFORE UPDATE trigger on 9 tables |
| `agents_snapshot_on_update()` | BEFORE UPDATE on agents — bumps version on config change, saves snapshot |
| `agents_resolve_for_channel(p_org_id, p_channel)` | Resolves best agent for org+channel (channel routing → platform default → org default) |
| `agents_track_template_use(p_template_id)` | Increments use_count on a response template |
| `agents_flag_stale_sources()` | Marks knowledge sources as 'outdated' when refresh interval has elapsed |

### Views

| View | Description |
|------|-------------|
| `v_agents_overview` | Agent summary with knowledge source and channel routing counts |
| `v_agent_performance_30d` | 30-day aggregated agent performance with conversion rate, confidence, tokens, and revenue |
| `v_knowledge_source_health` | Knowledge source status with attached agent count and refresh info |

---

## 8. Messaging

**Service**: `server/messaging/` | **Migration**: `1_messaging.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `conversation_status` | `open`, `pending_human`, `resolved`, `archived`, `blocked`, `expired` |
| `message_sender_type` | `customer`, `ai_agent`, `staff`, `system` |
| `message_role` | `user`, `assistant`, `system`, `tool` |
| `message_status` | `pending`, `sent`, `delivered`, `read`, `failed` |
| `message_type` | `text`, `image`, `audio`, `video`, `document`, `sticker`, `location`, `contact`, `template`, `button_reply`, `list_reply`, `quick_reply`, `system_event` |
| `booking_session_status` | `collecting_service`, `collecting_datetime`, `collecting_info`, `awaiting_confirmation`, `processing_payment`, `confirmed`, `abandoned` |
| `knowledge_source_type` | `text`, `url`, `file`, `faq`, `manual`, `database` |
| `knowledge_source_status` | `uploaded`, `processing`, `ready`, `failed` |
| `ai_agent_type` | `booking`, `support`, `followup`, `reminder`, `upsell`, `review_request` |
| `ai_provider` | `openai`, `anthropic`, `google`, `mistral`, `custom` |

### Tables

#### `agents` (messaging)
Lightweight agent reference for messaging context.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL DEFAULT 'Assistant' |
| `description` | `TEXT` | |
| `type` | `ai_agent_type` | NOT NULL DEFAULT 'booking' |
| `provider` | `ai_provider` | NOT NULL DEFAULT 'anthropic' |
| `model_name` | `TEXT` | NOT NULL DEFAULT 'claude-sonnet-4-5' |
| `api_key` | `TEXT` | ENCRYPTED |
| `temperature` | `NUMERIC(3,2)` | NOT NULL DEFAULT 0.7, CHECK (BETWEEN 0 AND 2) |
| `max_tokens` | `INT` | NOT NULL DEFAULT 1000, CHECK (> 0) |
| `system_prompt` | `TEXT` | NOT NULL DEFAULT '' |
| `greeting_message` | `TEXT` | |
| `fallback_message` | `TEXT` | |
| `allowed_tool_names` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `allowed_service_ids` | `UUID[]` | NOT NULL DEFAULT '{}' |
| `allowed_location_ids` | `UUID[]` | NOT NULL DEFAULT '{}' |
| `platform` | `TEXT` | |
| `primary_language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `additional_languages` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `handoff_enabled` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `handoff_after_turns` | `INT` | NOT NULL DEFAULT 5 |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `is_configured` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `knowledge_sources` (messaging)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `type` | `knowledge_source_type` | NOT NULL DEFAULT 'text' |
| `language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `raw_content` | `TEXT` | |
| `source_url` | `TEXT` | |
| `storage_path` | `TEXT` | |
| `file_mime_type` | `TEXT` | |
| `file_size_bytes` | `BIGINT` | |
| `processed_at` | `TIMESTAMPTZ` | |
| `summary` | `TEXT` | |
| `key_details` | `JSONB` | NOT NULL DEFAULT '[]' |
| `token_estimate` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `status` | `knowledge_source_status` | NOT NULL DEFAULT 'uploaded' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `agent_knowledge_sources` (messaging)
**PK**: (agent_id, knowledge_source_id)

| Column | Type | Constraints |
|--------|------|-------------|
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `knowledge_source_id` | `UUID` | NOT NULL, FK → knowledge_sources(id) ON DELETE CASCADE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `attached_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `conversation_flows` (messaging)

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `description` | `TEXT` | |
| `trigger_intent` | `TEXT` | NOT NULL |
| `trigger_keywords` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `steps` | `JSONB` | NOT NULL DEFAULT '[]' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `execution_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `conversations`
Omnichannel conversation threads with AI state, escalation, and routing.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `customer_id` | `UUID` | FK → customers service |
| `integration_id` | `UUID` | FK → integrations service |
| `agent_id` | `UUID` | FK → agents(id) ON DELETE SET NULL |
| `channel` | `TEXT` | NOT NULL |
| `platform` | `TEXT` | |
| `external_id` | `TEXT` | NOT NULL |
| `external_thread_id` | `TEXT` | |
| `external_user_id` | `TEXT` | |
| `external_user_name` | `TEXT` | |
| `status` | `conversation_status` | NOT NULL DEFAULT 'open' |
| `ai_enabled` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `escalated_to_human` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `escalated_at` | `TIMESTAMPTZ` | |
| `escalation_reason` | `TEXT` | |
| `assigned_to` | `UUID` | FK → staff/users |
| `last_message_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `last_ai_response_at` | `TIMESTAMPTZ` | |
| `resolved_at` | `TIMESTAMPTZ` | |
| `handed_off_at` | `TIMESTAMPTZ` | |
| `message_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `turn_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `intent` | `TEXT` | |
| `active_booking_session_id` | `UUID` | FK → ai_booking_sessions(id) ON DELETE SET NULL |
| `resulting_entity_type` | `TEXT` | |
| `resulting_entity_id` | `UUID` | |
| `context` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: BRIN on created_at, GIN on context

#### `messages`
High-volume message store with AI metadata and delivery tracking.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `conversation_id` | `UUID` | NOT NULL, FK → conversations(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL (denormalized for RLS) |
| `role` | `message_role` | |
| `sender_type` | `message_sender_type` | NOT NULL |
| `sender_id` | `UUID` | |
| `content` | `TEXT` | NOT NULL |
| `message_type` | `message_type` | NOT NULL DEFAULT 'text' |
| `media_url` | `TEXT` | |
| `media_urls` | `TEXT[]` | NOT NULL DEFAULT '{}' |
| `media_type` | `TEXT` | |
| `external_id` | `TEXT` | |
| `external_message_id` | `TEXT` | |
| `status` | `message_status` | NOT NULL DEFAULT 'sent' |
| `delivered_at` | `TIMESTAMPTZ` | |
| `read_at` | `TIMESTAMPTZ` | |
| `error_message` | `TEXT` | |
| `ai_intent` | `TEXT` | |
| `ai_entities` | `JSONB` | |
| `ai_confidence` | `NUMERIC(3,2)` | CHECK (BETWEEN 0 AND 1) |
| `ai_processed_at` | `TIMESTAMPTZ` | |
| `requires_human` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `function_call` | `JSONB` | |
| `function_result` | `JSONB` | |
| `tokens_used` | `INT` | |
| `latency_ms` | `INT` | CHECK (>= 0) |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: BRIN on created_at, GIN on ai_entities

#### `ai_booking_sessions`
Multi-step booking FSM managed by AI.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `conversation_id` | `UUID` | NOT NULL, FK → conversations(id) ON DELETE CASCADE |
| `customer_id` | `UUID` | |
| `status` | `booking_session_status` | NOT NULL DEFAULT 'collecting_service' |
| `current_step` | `INT` | NOT NULL DEFAULT 1, CHECK (>= 1) |
| `selected_service_id` | `UUID` | |
| `selected_staff_id` | `UUID` | |
| `selected_location_id` | `UUID` | |
| `selected_start_time` | `TIMESTAMPTZ` | |
| `selected_end_time` | `TIMESTAMPTZ` | |
| `selected_timezone` | `TEXT` | |
| `collected_name` | `TEXT` | |
| `collected_email` | `TEXT` | |
| `collected_phone` | `TEXT` | |
| `custom_fields` | `JSONB` | NOT NULL DEFAULT '{}' |
| `promo_code` | `TEXT` | |
| `promo_discount_amount` | `NUMERIC(10,2)` | |
| `slots_offered` | `JSONB` | NOT NULL DEFAULT '[]' |
| `confirmation_sent_at` | `TIMESTAMPTZ` | |
| `confirmation_expires_at` | `TIMESTAMPTZ` | |
| `confirmed_at` | `TIMESTAMPTZ` | |
| `resulting_entity_id` | `UUID` | |
| `resulting_entity_type` | `TEXT` | DEFAULT 'appointment' |
| `ai_confidence` | `NUMERIC(3,2)` | CHECK (BETWEEN 0 AND 1) |
| `attempt_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `last_error` | `TEXT` | |
| `abandon_reason` | `TEXT` | |
| `expires_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() + 30 minutes |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

#### `ai_tool_calls`
Append-only audit log for AI tool/function calls.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `conversation_id` | `UUID` | NOT NULL, FK → conversations(id) ON DELETE CASCADE |
| `message_id` | `UUID` | FK → messages(id) ON DELETE SET NULL |
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `session_id` | `UUID` | FK → ai_booking_sessions(id) ON DELETE SET NULL |
| `tool_name` | `TEXT` | NOT NULL |
| `input_params` | `JSONB` | NOT NULL DEFAULT '{}' |
| `output_result` | `JSONB` | |
| `success` | `BOOLEAN` | |
| `error_message` | `TEXT` | |
| `duration_ms` | `INT` | CHECK (>= 0) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Indexes**: BRIN on created_at

#### `ai_fallback_rules`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `condition` | `TEXT` | NOT NULL, CHECK IN ('low_confidence', 'unknown_intent', 'multiple_intents', 'error', 'timeout', 'max_turns_exceeded') |
| `threshold` | `NUMERIC(3,2)` | CHECK (BETWEEN 0 AND 1) |
| `action` | `TEXT` | NOT NULL, CHECK IN ('escalate', 'use_template', 'request_clarification', 'end_conversation', 'retry') |
| `template_message` | `TEXT` | |
| `notify_staff` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `priority` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `ai_agent_metrics`
Daily aggregated metrics per AI agent.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `agent_id` | `UUID` | NOT NULL, FK → agents(id) ON DELETE CASCADE |
| `metric_date` | `DATE` | NOT NULL |
| `conversations_total` | `INT` | NOT NULL DEFAULT 0 |
| `conversations_converted` | `INT` | NOT NULL DEFAULT 0 |
| `conversations_handed_off` | `INT` | NOT NULL DEFAULT 0 |
| `messages_sent` | `INT` | NOT NULL DEFAULT 0 |
| `avg_turns_to_convert` | `NUMERIC(5,2)` | |
| `avg_latency_ms` | `INT` | |
| `tokens_used` | `INT` | NOT NULL DEFAULT 0 |
| `revenue_generated` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(agent_id, metric_date)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `msg_set_updated_at()` | BEFORE UPDATE trigger on 6 tables |
| `msg_update_conversation_stats()` | AFTER INSERT on messages — updates conversation counters |
| `msg_archive_stale_conversations(p_days)` | Archives open conversations with no activity for p_days |
| `msg_expire_booking_sessions()` | Marks expired booking sessions as 'abandoned' |

### Views

| View | Description |
|------|-------------|
| `v_ai_conversation_metrics` | Daily conversation stats per org and channel |
| `v_ai_booking_funnel` | AI booking session funnel with conversion and abandonment rates |
| `v_agent_performance` | Agent-level conversation KPIs and conversion rates |

---

## 9. Notifications

**Service**: `server/notifications/` | **Migration**: `1_notifications.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `notification_channel` | `email`, `sms`, `whatsapp`, `push`, `in_app`, `webhook` |
| `notification_category` | `booking`, `cancellation`, `reminder`, `payment`, `payout`, `system`, `ai`, `marketing`, `security` |
| `notification_timing_type` | `before`, `after`, `on_event`, `recurring` |
| `notification_status` | `pending`, `sent`, `delivered`, `read`, `failed`, `cancelled`, `bounced` |
| `template_type` | `confirmation`, `reminder`, `cancellation`, `reschedule`, `follow_up`, `review_request`, `no_show`, `waitlist_available`, `payment_receipt`, `payment_failed`, `payment_confirmation`, `intake_form`, `welcome`, `custom` |

### Tables

#### `communication_templates`
Reusable notification templates per org and channel with variable interpolation.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `name` | `TEXT` | NOT NULL |
| `template_type` | `template_type` | NOT NULL |
| `channel` | `notification_channel` | NOT NULL |
| `subject` | `TEXT` | For email |
| `body_html` | `TEXT` | For email |
| `body_text` | `TEXT` | Fallback / SMS / WhatsApp |
| `variables` | `JSONB` | NOT NULL DEFAULT '[]' |
| `locale` | `TEXT` | NOT NULL DEFAULT 'en' |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

#### `notification_preferences`
Per-entity notification preference configuration.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL |
| `channel` | `notification_channel` | NOT NULL |
| `timing_type` | `notification_timing_type` | NOT NULL DEFAULT 'on_event' |
| `timing_minutes` | `INT` | NOT NULL DEFAULT 0 |
| `template_id` | `UUID` | FK → communication_templates(id) ON DELETE SET NULL |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, entity_type, entity_id, event_type, channel, timing_minutes)

#### `notification_schedules`
Queued future notification sends (reminders, follow-ups).

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `recipient_type` | `TEXT` | NOT NULL DEFAULT 'customer' |
| `recipient_id` | `UUID` | NOT NULL |
| `recipient_contact` | `TEXT` | NOT NULL |
| `channel` | `notification_channel` | NOT NULL |
| `template_id` | `UUID` | FK → communication_templates(id) ON DELETE SET NULL |
| `timing_minutes` | `INT` | NOT NULL |
| `subject` | `TEXT` | |
| `body` | `TEXT` | NOT NULL |
| `template_vars` | `JSONB` | NOT NULL DEFAULT '{}' |
| `scheduled_for` | `TIMESTAMPTZ` | NOT NULL |
| `status` | `notification_status` | NOT NULL DEFAULT 'pending' |
| `sent_at` | `TIMESTAMPTZ` | |
| `error_message` | `TEXT` | |
| `attempts` | `SMALLINT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `max_attempts` | `SMALLINT` | NOT NULL DEFAULT 3 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: BRIN on scheduled_for

#### `notifications`
In-app notification feed.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `user_id` | `UUID` | NOT NULL (FK → auth.users) |
| `organization_id` | `UUID` | |
| `category` | `notification_category` | NOT NULL |
| `title` | `TEXT` | NOT NULL |
| `message` | `TEXT` | NOT NULL |
| `action_url` | `TEXT` | |
| `icon` | `TEXT` | |
| `priority` | `SMALLINT` | NOT NULL DEFAULT 3, CHECK (BETWEEN 1 AND 5) |
| `data` | `JSONB` | NOT NULL DEFAULT '{}' |
| `read_at` | `TIMESTAMPTZ` | |
| `sent_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Indexes**: BRIN on created_at

#### `notification_log` (PARTITIONED BY RANGE)
Append-only delivery log partitioned monthly.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `organization_id` | `UUID` | NOT NULL |
| `entity_type` | `TEXT` | |
| `entity_id` | `UUID` | |
| `recipient_id` | `UUID` | |
| `template_id` | `UUID` | |
| `channel` | `notification_channel` | NOT NULL |
| `recipient_contact` | `TEXT` | NOT NULL |
| `subject` | `TEXT` | |
| `body` | `TEXT` | |
| `status` | `notification_status` | NOT NULL DEFAULT 'sent' |
| `provider` | `TEXT` | 'sendgrid', 'twilio', 'meta' |
| `provider_message_id` | `TEXT` | |
| `error_message` | `TEXT` | |
| `sent_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `delivered_at` | `TIMESTAMPTZ` | |
| `opened_at` | `TIMESTAMPTZ` | |
| `clicked_at` | `TIMESTAMPTZ` | |

**PK**: (id, sent_at) | **Partition**: RANGE (sent_at)
**Indexes**: BRIN on sent_at

#### `push_device_tokens`
FCM / APNs device tokens.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `user_id` | `UUID` | NOT NULL (FK → auth.users) |
| `organization_id` | `UUID` | |
| `platform` | `TEXT` | NOT NULL, CHECK IN ('ios', 'android', 'web') |
| `provider` | `TEXT` | NOT NULL, CHECK IN ('fcm', 'apns', 'web_push') |
| `token` | `TEXT` | NOT NULL |
| `device_name` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `last_used_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(user_id, provider, token)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `notif_set_updated_at()` | BEFORE UPDATE trigger on 4 tables |
| `notif_create_monthly_partitions()` | Creates 3 months ahead of notification_log partitions via pg_cron |
| `notif_mark_sent(p_schedule_id, p_provider_msg, p_error)` | Marks a notification schedule as sent/failed |
| `notif_get_pending_schedules(p_batch_size)` | Returns pending schedules for workers with FOR UPDATE SKIP LOCKED |
| `notif_delivery_stats(p_org_id)` | Returns delivery rate stats per channel for the last 30 days |

### Views

| View | Description |
|------|-------------|
| `v_notification_queue` | Pending notification schedules due within 5 minutes |
| `v_unread_notifications` | Unread in-app notifications ordered by priority and recency |

---

## 10. Integrations

**Service**: `server/integrations/` | **Migration**: `1_integrations.up.sql`

### Enums

| Enum Name | Values |
|-----------|--------|
| `integration_type` | `calendar`, `social`, `crm`, `email`, `payment`, `video`, `sms`, `analytics`, `storage`, `custom` |
| `sync_direction` | `import`, `export`, `bidirectional`, `none` |
| `sync_status` | `idle`, `syncing`, `synced`, `error`, `paused`, `expired` |
| `calendar_provider` | `google`, `microsoft`, `apple`, `caldav`, `yahoo`, `custom` |
| `social_platform` | `instagram`, `whatsapp`, `messenger`, `telegram`, `tiktok`, `twitter`, `linkedin`, `google_business`, `custom` |
| `video_provider` | `zoom`, `google_meet`, `teams`, `whereby`, `daily`, `custom` |
| `whatsapp_template_status` | `pending`, `approved`, `rejected`, `paused` |
| `whatsapp_template_category` | `authentication`, `marketing`, `utility` |

### Tables

#### `integrations`
Third-party integration registry with encrypted tokens.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `user_scoped_id` | `UUID` | |
| `integration_type` | `integration_type` | NOT NULL |
| `provider_name` | `TEXT` | NOT NULL |
| `external_id` | `TEXT` | NOT NULL |
| `external_name` | `TEXT` | |
| `access_token` | `TEXT` | ENCRYPTED |
| `refresh_token` | `TEXT` | ENCRYPTED |
| `token_expires_at` | `TIMESTAMPTZ` | |
| `scope` | `TEXT` | |
| `sync_direction` | `sync_direction` | NOT NULL DEFAULT 'bidirectional' |
| `sync_status` | `sync_status` | NOT NULL DEFAULT 'idle' |
| `sync_enabled` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `last_sync_at` | `TIMESTAMPTZ` | |
| `last_error` | `TEXT` | |
| `ai_enabled` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `webhook_verified` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `webhook_secret_hash` | `TEXT` | HMAC-SHA256(raw_secret) |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `config` | `JSONB` | NOT NULL DEFAULT '{}' |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraints**: UNIQUE(organization_id, integration_type, provider_name, external_id), UNIQUE NULLS NOT DISTINCT (user_scoped_id, integration_type, provider_name)

#### `integration_sync_logs`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `integration_id` | `UUID` | NOT NULL, FK → integrations(id) ON DELETE CASCADE |
| `sync_type` | `TEXT` | NOT NULL, CHECK IN ('import', 'export', 'delete', 'update', 'full') |
| `event_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `success_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `error_count` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `errors` | `JSONB` | |
| `started_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `completed_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Indexes**: BRIN on started_at

#### `calendar_connections`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `integration_id` | `UUID` | NOT NULL, FK → integrations(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `user_scoped_id` | `UUID` | |
| `provider` | `calendar_provider` | NOT NULL |
| `external_account_email` | `TEXT` | |
| `sync_status` | `sync_status` | NOT NULL DEFAULT 'idle' |
| `sync_direction` | `TEXT` | NOT NULL DEFAULT 'bidirectional' |
| `last_synced_at` | `TIMESTAMPTZ` | |
| `metadata` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(integration_id)

#### `calendar_events`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `connection_id` | `UUID` | NOT NULL, FK → calendar_connections(id) ON DELETE CASCADE |
| `user_scoped_id` | `UUID` | |
| `internal_event_id` | `UUID` | |
| `internal_event_type` | `TEXT` | |
| `external_event_id` | `TEXT` | NOT NULL |
| `external_calendar_id` | `TEXT` | |
| `title` | `TEXT` | |
| `starts_at` | `TIMESTAMPTZ` | NOT NULL |
| `ends_at` | `TIMESTAMPTZ` | NOT NULL |
| `is_blocker` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `synced_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraints**: UNIQUE(connection_id, external_event_id), CHECK(ends_at > starts_at)

#### `social_channel_configs`
WhatsApp Business, Instagram, Telegram, etc.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `integration_id` | `UUID` | NOT NULL, FK → integrations(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `platform` | `social_platform` | NOT NULL |
| `phone_number_id` | `TEXT` | |
| `waba_id` | `TEXT` | |
| `display_phone_number` | `TEXT` | |
| `instagram_account_id` | `TEXT` | |
| `facebook_page_id` | `TEXT` | |
| `telegram_bot_token` | `TEXT` | ENCRYPTED |
| `telegram_bot_username` | `TEXT` | |
| `daily_message_limit` | `INT` | NOT NULL DEFAULT 1000, CHECK (> 0) |
| `messages_sent_today` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `last_rate_reset_date` | `DATE` | NOT NULL DEFAULT CURRENT_DATE |
| `is_verified` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `verify_token` | `TEXT` | |
| `webhook_url` | `TEXT` | |
| `config` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, platform, integration_id)

#### `whatsapp_templates`
Meta WhatsApp message templates with approval workflow.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `social_config_id` | `UUID` | NOT NULL, FK → social_channel_configs(id) ON DELETE CASCADE |
| `template_name` | `TEXT` | NOT NULL |
| `display_name` | `TEXT` | NOT NULL |
| `category` | `whatsapp_template_category` | NOT NULL |
| `language` | `TEXT` | NOT NULL DEFAULT 'en' |
| `status` | `whatsapp_template_status` | NOT NULL DEFAULT 'pending' |
| `meta_template_id` | `TEXT` | |
| `rejection_reason` | `TEXT` | |
| `header_type` | `TEXT` | CHECK IN ('text', 'image', 'video', 'document') |
| `header_content` | `TEXT` | |
| `body_text` | `TEXT` | NOT NULL |
| `footer_text` | `TEXT` | |
| `buttons` | `JSONB` | NOT NULL DEFAULT '[]' |
| `variables_schema` | `JSONB` | NOT NULL DEFAULT '[]' |
| `submitted_at` | `TIMESTAMPTZ` | |
| `approved_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, template_name, language)

#### `video_meeting_configs`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `integration_id` | `UUID` | NOT NULL, FK → integrations(id) ON DELETE CASCADE |
| `organization_id` | `UUID` | NOT NULL |
| `user_scoped_id` | `UUID` | |
| `provider` | `video_provider` | NOT NULL |
| `account_id` | `TEXT` | |
| `is_active` | `BOOLEAN` | NOT NULL DEFAULT TRUE |
| `is_default` | `BOOLEAN` | NOT NULL DEFAULT FALSE |
| `config` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE(organization_id, user_scoped_id, provider)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `intg_set_updated_at()` | BEFORE UPDATE trigger on 6 tables |
| `intg_reset_daily_message_counters()` | Resets social channel daily message counters (midnight pg_cron) |
| `intg_mark_error(p_integration_id, p_error)` | Marks integration sync_status as 'error' with message |

### Views

| View | Description |
|------|-------------|
| `v_integrations_status` | Integration status with last sync errors via LATERAL subquery |
| `v_calendar_connections_status` | Calendar connections with event counts and blocker stats |

---

## 11. Usage

**Service**: `server/usage/` | **Migrations**: `1_usage.up.sql`, `2_usage_metrics.up.sql`

### Enums

None defined in this service (event_type and event_category use TEXT with CHECK constraints).

### Tables

#### `analytics_events` (PARTITIONED BY RANGE)
Append-only event stream partitioned monthly.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `organization_id` | `UUID` | NOT NULL |
| `event_type` | `TEXT` | NOT NULL |
| `event_category` | `TEXT` | NOT NULL, CHECK IN ('booking', 'payment', 'engagement', 'ai', 'system', 'social', 'auth', 'subscription', 'notification', 'integration') |
| `entity_type` | `TEXT` | |
| `entity_id` | `UUID` | |
| `actor_type` | `TEXT` | |
| `actor_id` | `UUID` | |
| `session_id` | `TEXT` | |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `properties` | `JSONB` | NOT NULL DEFAULT '{}' |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**PK**: (id, created_at) | **Partition**: RANGE (created_at)
**Indexes**: BRIN on created_at, GIN on properties

#### `daily_metrics`
Materialized KPI snapshots per org/location/staff/service.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `location_id` | `UUID` | |
| `staff_id` | `UUID` | |
| `service_id` | `UUID` | |
| `metric_date` | `DATE` | NOT NULL |
| `total_bookings` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `completed_bookings` | `INT` | NOT NULL DEFAULT 0 |
| `cancelled_bookings` | `INT` | NOT NULL DEFAULT 0 |
| `no_show_bookings` | `INT` | NOT NULL DEFAULT 0 |
| `rescheduled_bookings` | `INT` | NOT NULL DEFAULT 0 |
| `gross_revenue` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `refunded_amount` | `NUMERIC(12,2)` | NOT NULL DEFAULT 0 |
| `net_revenue` | `NUMERIC(12,2)` | GENERATED ALWAYS AS (gross_revenue - refunded_amount) STORED |
| `new_customers` | `INT` | NOT NULL DEFAULT 0 |
| `returning_customers` | `INT` | NOT NULL DEFAULT 0 |
| `booking_page_views` | `INT` | NOT NULL DEFAULT 0 |
| `booking_page_conversions` | `INT` | NOT NULL DEFAULT 0 |
| `booking_conversion_rate` | `NUMERIC(5,2)` | GENERATED ALWAYS AS (CASE WHEN booking_page_views > 0 THEN ROUND(booking_page_conversions::NUMERIC / booking_page_views * 100, 2) ELSE 0 END) STORED |
| `ai_conversations` | `INT` | NOT NULL DEFAULT 0 |
| `ai_bookings` | `INT` | NOT NULL DEFAULT 0 |
| `ai_escalations` | `INT` | NOT NULL DEFAULT 0 |
| `ai_avg_confidence` | `NUMERIC(3,2)` | |
| `waitlist_joins` | `INT` | NOT NULL DEFAULT 0 |
| `waitlist_conversions` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `deleted_at` | `TIMESTAMPTZ` | |

**Constraint**: UNIQUE NULLS NOT DISTINCT (organization_id, location_id, staff_id, service_id, metric_date)
**Indexes**: BRIN on metric_date

#### `ai_booking_analytics`
AI booking funnel metrics per channel per day.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `channel` | `TEXT` | NOT NULL |
| `metric_date` | `DATE` | NOT NULL |
| `conversations_started` | `INT` | NOT NULL DEFAULT 0 |
| `booking_intents_detected` | `INT` | NOT NULL DEFAULT 0 |
| `sessions_started` | `INT` | NOT NULL DEFAULT 0 |
| `sessions_confirmed` | `INT` | NOT NULL DEFAULT 0 |
| `sessions_abandoned` | `INT` | NOT NULL DEFAULT 0 |
| `sessions_escalated` | `INT` | NOT NULL DEFAULT 0 |
| `avg_steps_to_booking` | `NUMERIC(4,2)` | |
| `avg_session_duration_sec` | `INT` | |
| `avg_ai_confidence` | `NUMERIC(3,2)` | CHECK (BETWEEN 0 AND 1) |
| `total_tool_calls` | `INT` | NOT NULL DEFAULT 0 |
| `failed_tool_calls` | `INT` | NOT NULL DEFAULT 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, channel, metric_date)

#### `audit_logs` (PARTITIONED BY RANGE)
Compliance-grade audit trail. Append-only, partitioned monthly.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `organization_id` | `UUID` | |
| `user_id` | `UUID` | |
| `action` | `TEXT` | NOT NULL, CHECK IN ('create', 'update', 'delete', 'view', 'export', 'login', 'logout', 'invite', 'revoke', 'approve', 'reject') |
| `entity_type` | `TEXT` | NOT NULL |
| `entity_id` | `UUID` | NOT NULL |
| `old_data` | `JSONB` | |
| `new_data` | `JSONB` | |
| `changes` | `JSONB` | |
| `ip_address` | `INET` | |
| `user_agent` | `TEXT` | |
| `session_id` | `TEXT` | |
| `request_id` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**PK**: (id, created_at) | **Partition**: RANGE (created_at)
**Indexes**: BRIN on created_at

#### `service_health_snapshots` (PARTITIONED BY RANGE)
Time-series monitoring data.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | NOT NULL DEFAULT gen_random_uuid() |
| `service_name` | `TEXT` | NOT NULL |
| `status` | `TEXT` | NOT NULL, CHECK IN ('healthy', 'degraded', 'down') |
| `latency_p50_ms` | `INT` | |
| `latency_p95_ms` | `INT` | |
| `latency_p99_ms` | `INT` | |
| `error_rate_pct` | `NUMERIC(5,2)` | |
| `active_conns` | `INT` | |
| `details` | `JSONB` | NOT NULL DEFAULT '{}' |
| `measured_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**PK**: (id, measured_at) | **Partition**: RANGE (measured_at)
**Indexes**: BRIN on measured_at

#### `feature_usage`

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `feature_key` | `TEXT` | NOT NULL |
| `first_used_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `last_used_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `use_count` | `BIGINT` | NOT NULL DEFAULT 1, CHECK (>= 1) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, feature_key)

#### Migration 002: `usage_metrics` (usage)
Subscription usage tracking for metered billing.

| Column | Type | Constraints |
|--------|------|-------------|
| `id` | `UUID` | PK, DEFAULT `gen_random_uuid()` |
| `organization_id` | `UUID` | NOT NULL |
| `metric_key` | `TEXT` | NOT NULL |
| `value` | `INT` | NOT NULL DEFAULT 0, CHECK (>= 0) |
| `limit_value` | `INT` | NULL = unlimited |
| `period_start` | `TIMESTAMPTZ` | NOT NULL |
| `period_end` | `TIMESTAMPTZ` | NOT NULL |
| `last_reset_at` | `TIMESTAMPTZ` | |
| `created_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL DEFAULT NOW() |

**Constraint**: UNIQUE(organization_id, metric_key, period_start)

### Functions & Triggers

| Function | Purpose |
|----------|---------|
| `usage_set_updated_at()` | BEFORE UPDATE trigger on 3 tables + usage_metrics |
| `usage_create_monthly_partitions()` | Creates 3 months ahead partitions for analytics_events, audit_logs, service_health_snapshots |
| `usage_upsert_daily_metric(p_org_id, p_date, p_metric_json)` | Upserts daily KPI metrics from JSON (idempotent) |
| `usage_track_feature(p_org_id, p_feature_key)` | Upserts feature usage counter |
| `usage_drop_old_partitions(p_retention_months, p_dry_run)` | Drops partitions older than retention window (default 24 months) |
| `usage_health_check()` | Returns current system health: connections, bloat, long queries, partitions |

### Views

| View | Description |
|------|-------------|
| `v_daily_revenue_trend` | Daily revenue with rolling 30-day window and completion rate |
| `v_ai_funnel_summary` | AI booking funnel with conversion, abandonment, and tool failure rates |
| `v_feature_adoption` | Cross-org feature adoption stats (orgs using, total uses, avg per org) |
| `v_org_kpi_snapshot` | 30-day KPI snapshot per org with AI conversion percentage |

---

## 12. Cross-service Relationships

The Clockee platform follows Encore's **service-level database isolation** — each microservice has its own PostgreSQL database and cannot directly reference foreign keys across service boundaries. Instead, cross-service references use **logical UUID references** without formal FK constraints at the database level, enforced by the application layer.

### Foreign Key Patterns

| Pattern | Description |
|---------|-------------|
| **UUID References** | All cross-service IDs are stored as `UUID` columns with no FK constraint. Referential integrity is enforced by the application layer. |
| **Provider IDs** | Third-party identifiers (Stripe `pi_xxx`, `sub_xxx`, etc.) are stored as `TEXT` with a UNIQUE constraint for idempotency. |
| **Encrypted tokens** | OAuth tokens, API keys, and bot tokens are encrypted at the application layer (AES-256-GCM) before storage. The DB never sees plaintext. |
| **Denormalized fields** | Columns like `organization_id` are denormalized into high-volume tables (messages, appointment_history) to avoid JOINs across services for RLS filtering. |

### organization_id — Universal Partition Key

`organization_id` is present on **every tenant-scoped table** across all 11 services. It serves as:
- The primary RLS policy dimension
- The shard key for multi-tenant isolation
- The leading column on most indexes

### Cross-service Reference Map

| Source Service | Reference | Target Service | How |
|----------------|-----------|---------------|-----|
| **scheduling** | `customer_id` on appointments/waitlist/attendees | **customers** | UUID, no FK |
| **scheduling** | `user_id` on staff | **authentication** | UUID, no FK |
| **payments** | `customer_id` on payments/orders/invoices/gift_cards | **customers** | UUID, no FK |
| **payments** | `organization_id` across all tables | **organizations** | UUID, no FK |
| **subscriptions** | `customer_id` on customer_packages/memberships | **customers** | UUID, no FK |
| **subscriptions** | `organization_id` on subscriptions/usage_metrics | **organizations** | UUID, no FK |
| **subscriptions** | `payment_id` on customer_packages | **payments** | UUID, no FK |
| **messaging** | `customer_id` on conversations | **customers** | UUID, no FK |
| **messaging** | `integration_id` on conversations | **integrations** | UUID, no FK |
| **messaging** | `agent_id` on conversations/tool_calls | **agents** | UUID, FK within same service |
| **notifications** | `user_id` on notifications/push_tokens | **authentication** | UUID, no FK |
| **integrations** | `organization_id` on all tables | **organizations** | UUID, no FK |
| **usage** | `organization_id` on all tables | **organizations** | UUID, no FK |

### Entity References by ID Only

Cross-service entities are referenced **by UUID only** — no service stores the full entity data from another service:
- `appointment_id` in payments → scheduling service
- `payment_id` in subscriptions → payments service
- `appointment_id` in messaging/gift_cards → scheduling service
- `staff_id`, `service_id`, `location_id` in scheduling → within the same service DB

### Encore's Service Isolation

Each service runs in its own PostgreSQL database created and managed by Encore. Cross-service queries require:
1. **Application-layer joins** — fetching data from one service, then calling another service's API
2. **Shared read replicas** — for read-heavy cross-service lookups (planned)
3. **Event-driven sync** — via message queues for eventual consistency (planned)

---

## 13. Architecture Patterns

### Multi-tenancy via organization_id

Every tenant-scoped table across all services includes an `organization_id` column (UUID, NOT NULL). This enables:
- **Row-Level Security (RLS)**: All tables have RLS placeholders ready for `organization_id = current_setting('app.current_org_id')` policies
- **Index prefix**: Most indexes start with `organization_id` for efficient tenant-scoped queries
- **Sharding readiness**: The `organization_id` column serves as the natural shard key for future horizontal scaling
- **Data isolation**: Application-level enforcement ensures cross-tenant data separation

### Soft Deletes (deleted_at)

The vast majority of tables implement **soft deletes** via a nullable `deleted_at TIMESTAMPTZ` column. This pattern:
- Preserves data for audit and recovery
- Enables "trash" / restore workflows
- All queries and indexes include `WHERE deleted_at IS NULL` to filter out soft-deleted rows
- Partitioned and append-only tables (analytics_events, audit_logs, notification_log, etc.) do **not** have soft deletes

### Partitioned Tables (RANGE by Month)

High-volume, time-series tables use **RANGE partitioning** to manage data lifecycle and query performance:

| Table | Partition Key | Service |
|-------|--------------|---------|
| `notification_log` | `sent_at` | notifications |
| `analytics_events` | `created_at` | usage |
| `audit_logs` | `created_at` | usage |
| `service_health_snapshots` | `measured_at` | usage |
| `webhook_deliveries` | `created_at` | organizations |
| `audit_logs` (orgs) | `created_at` | organizations |

Partitions are created proactively by functions like `usage_create_monthly_partitions()` and `notif_create_monthly_partitions()` (intended to run via pg_cron). Old partitions are dropped by `usage_drop_old_partitions()` with a configurable retention window (default 24 months).

### BRIN Indexes on Time-Series Columns

Block Range INdexes (BRIN) are used on high-volume append-only tables for efficient time-range scans at minimal index size:

| Table | BRIN Column |
|-------|-------------|
| `appointments` | `start_time` |
| `payments` | `created_at` |
| `analytics_events` | `created_at` |
| `audit_logs` | `created_at` |
| `notification_log` | `sent_at` |
| `notifications` | `created_at` |
| `daily_metrics` | `metric_date` |
| `agent_performance_metrics` | `metric_date` |
| `ai_agent_metrics` | `metric_date` |
| `ai_tool_calls` | `created_at` |
| `conversations` | `created_at` |
| `messages` | `created_at` |
| `integration_sync_logs` | `started_at` |
| `notification_schedules` | `scheduled_for` |
| `service_health_snapshots` | `measured_at` |

### Generated Columns (STORED)

Computed values are stored as `GENERATED ALWAYS AS (... ) STORED` to avoid runtime calculation:

| Table | Column | Expression |
|-------|--------|------------|
| `orders` | `total` | subtotal + tax_amount + tip_amount - discount_amount |
| `order_items` | `total` | quantity * unit_price - discount_amount |
| `customer_packages` | `sessions_remaining` | sessions_total - sessions_used |
| `daily_metrics` | `net_revenue` | gross_revenue - refunded_amount |
| `daily_metrics` | `booking_conversion_rate` | booking_page_conversions / booking_page_views * 100 |
| `platform_transactions` | (CHECK) | net_amount = gross_amount - platform_fee - stripe_fee |

### JSONB for Flexible Schemas

JSONB columns are used extensively for extensible, schema-less data:

| Pattern | Examples |
|---------|----------|
| **Metadata** | `metadata JSONB NOT NULL DEFAULT '{}'` on most tables |
| **Configuration** | `config`, `embed_settings`, `custom_branding`, `custom_fields` |
| **Context** | `context` on conversations, `properties` on analytics_events |
| **Variable definitions** | `variables` on templates, `fields` on forms |
| **State machine steps** | `steps` on conversation_flows |
| **Structured data** | `address`, `social_links`, `key_details`, `slots_offered` |
| **Dynamic schemas** | `custom_fields` on appointments and booking sessions |

GIN indexes are created on many JSONB columns for efficient `@>`, `?`, and `->>` queries.

### Enum Types for Domain Values

PostgreSQL `ENUM` types enforce domain values at the database level. The schema defines **60+ enum types** across all services, covering:
- Status workflows (payment_status, appointment_status, subscription_status)
- Channel/platform classification (notification_channel, social_platform, booking_source)
- Type discriminators (resource_type, agent_type, integration_type)
- Quality metrics (refund_reason, fallback_condition, rating scales)

### Encrypted Columns at Application Layer

Sensitive data is **never stored in plaintext**. The application layer (Go) encrypts before INSERT and decrypts after SELECT:

| Service | Encrypted Fields | Algorithm |
|---------|-----------------|-----------|
| authentication | OAuth tokens (access, refresh, id), TOTP secrets | AES-256-GCM |
| agents | API keys (`api_key_encrypted`) | AES-256-GCM |
| messaging | API keys (`api_key`) | AES-256-GCM |
| integrations | OAuth tokens, Telegram bot tokens, webhook secrets | AES-256-GCM / HMAC-SHA256 |

### UUID PKs with gen_random_uuid()

All primary keys use `UUID` with `DEFAULT gen_random_uuid()`, providing:
- **Uniqueness across services** — no ID collision when merging data
- **Security** — no sequential ID enumeration attacks
- **Distributed-friendly** — IDs can be generated client-side or offline

### updated_at Triggers

Most tables have an `updated_at` column managed by a BEFORE UPDATE trigger. Each service defines its own `xxx_set_updated_at()` function that sets `NEW.updated_at = NOW()`. The trigger pattern uses dynamic SQL to apply to all tables in the service via a PL/pgSQL `DO` block.

### Security Definer Functions

Functions that operate across tenant boundaries or perform privileged operations use `SECURITY DEFINER SET search_path = public, pg_catalog` to ensure:
- Consistent permission elevation for cross-service queries
- Protection against search-path injection attacks
- Controlled access to sensitive operations (promo validation, refund checking, partition management)

### Row-Level Security Placeholders

All migration files include RLS placeholder sections at the bottom, ready for future policy implementation. The intended pattern is:
```sql
ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON table_name
    USING (organization_id = current_setting('app.current_org_id')::UUID);
```

### Statistics Objects

Extended statistics objects (`CREATE STATISTICS`) are created for correlated column pairs to improve the query planner's cardinality estimates:

| Service | Statistics |
|---------|------------|
| scheduling | stats_appt_org_time, stats_appt_staff_status |
| payments | stats_payments_org_status |
| subscriptions | stats_usage_org_key, stats_cust_pkg_org_status |
| agents | stats_agents_org_type, stats_ks_org_status |
| messaging | stats_messages_conv_time, stats_conv_agent_status |

### Append-only Tables

Several tables are **append-only** (no UPDATE/DELETE after insert), serving as immutable audit trails:

| Table | Purpose |
|-------|---------|
| `appointment_history` | Appointment lifecycle events |
| `analytics_events` | Platform event stream |
| `audit_logs` | Compliance-grade audit trail |
| `notification_log` | Notification delivery log |
| `ai_tool_calls` | AI tool call audit log |
| `integration_sync_logs` | Integration sync history |
| `loyalty_ledger` | Loyalty point transactions |
| `promo_code_usage` | Promo code redemptions |
| `package_usage` | Package session consumption |
| `subscription_events` | Subscription webhook events |

These lack `updated_at` and `deleted_at` columns, and use BRIN indexes optimized for time-range scans on `created_at`.

### Partition Management via pg_cron

Monthly partition management is handled by SECURITY DEFINER functions intended to run via pg_cron:

- `usage_create_monthly_partitions()` — creates 3 months ahead for analytics_events, audit_logs, service_health_snapshots
- `notif_create_monthly_partitions()` — creates 3 months ahead for notification_log
- `org_create_monthly_partitions()` — creates partitions for org-level audit_logs and webhook_deliveries
- `usage_drop_old_partitions(p_retention_months, p_dry_run)` — drops partitions beyond retention window (24 months default)

### GIN Indexes for Full-Text Search and Arrays

| Table | GIN Column | Purpose |
|-------|-----------|---------|
| `services` | `to_tsvector(name || description)` | Full-text service search |
| `users` | `email` (pg_trgm) | Email fuzzy search |
| `appointments` | `custom_fields` | JSONB property queries |
| `staff_pool_members` | `skills` | Skill-based matching |
| `agents` | `allowed_tool_names` | Tool whitelist search |
| `messages` | `ai_entities` | AI entity extraction queries |
| `analytics_events` | `properties` | Event property queries |
| `conversation_flows` | `trigger_keywords` | Keyword-triggered flows |
| `conversations` | `context` | Conversation context search |
| `integrations` | `config` | Integration config lookups |

---

## 14. Clinical

**Service**: `server/clinical/` | **Migration**: `1_clinical.up.sql` (v001 — scaffold only)

> ⚠️ **Migration vacía**. El archivo existe pero no contiene tablas, enums, funciones ni vistas. Pendiente de implementación.

---

## 15. Compliance

**Service**: `server/compliance/` | **Migration**: `1_compliance.up.sql` (v001 — scaffold only)

> ⚠️ **Migration vacía**. El archivo existe pero no contiene tablas, enums, funciones ni vistas. Pendiente de implementación.

---

## 16. Fiscal

**Service**: `server/fiscal/` | **Migration**: `1_fiscal.up.sql` (v001 — scaffold only)

> ⚠️ **Migration vacía**. El archivo existe pero no contiene tablas, enums, funciones ni vistas. Pendiente de implementación.

---

## 17. Imaging

**Service**: `server/imaging/` | **Migration**: `1_imaging.up.sql` (v001 — scaffold only)

> ⚠️ **Migration vacía**. El archivo existe pero no contiene tablas, enums, funciones ni vistas. Pendiente de implementación.

---

## 18. Inventory

**Service**: `server/inventory/` | **Migration**: `1_inventory.up.sql` (v001 — scaffold only)

> ⚠️ **Migration vacía**. El archivo existe pero no contiene tablas, enums, funciones ni vistas. Pendiente de implementación.
