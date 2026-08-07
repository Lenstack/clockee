# Spec Production-Ready — SaaS Odontológico Clockee con IA
## Especificación de producción para plataforma SaaS odontológica multi-tenant con agentes de IA

**Documento:** Especificación de producción para plataforma SaaS odontológica multi-tenant  
**Versión:** 3.0 (incorporando DDL real + correcciones P0/P1/P2)  
**Estado:** Ready for implementation  
**Stack:** Encore.go · Google ADK Go · PostgreSQL 14+ · Event-driven architecture · Object Storage cifrado (pendiente de implementación)  
**Owner:** Platform Engineering  
**Reviewers:** Security · Compliance · Clinical Ops · Billing Ops · Data/AI Governance · DPO  
**Última actualización:** 2026-08-07  

---

## 📋 Executive Summary (1 página)

Clockee es una plataforma SaaS multi-tenant para clínicas odontológicas en Colombia que combina gestión administrativa completa con agentes de IA supervisados por humanos. El sistema consta de **16 microservicios aislados** (11 ya implementados con DDL production-grade, 5 pendientes: `clinical`, `compliance`, `fiscal`, `imaging`, `inventory`), arquitectura event-driven con outbox transaccional, y orquestación de IA vía Google ADK Go.

**Diferenciadores clave:**
- Historia clínica odontológica con versionado append-only y cumplimiento Resolución 1995/1999
- Facturación electrónica DIAN con modo contingencia y reintento idempotente
- Agentes IA con proposals auditables, aprobación humana para acciones críticas, y kill switches multinivel
- RIPS/reportes regulatorios con validación pre-envío
- Trazabilidad completa de lotes, insumos y esterilización
- Data residency en Colombia (AWS `sa-east-1` fallback) con DPA para LLM providers

**Estado actual:** 136 tablas implementadas en 11 servicios (124 nombres únicos); 5 servicios pendientes de DDL; infraestructura base lista; agentes IA en shadow mode; Object storage pendiente de implementación.

**Próximos hitos:** Implementar servicios pendientes (S09-S14) → Implementar Object Storage cifrado → Agregar outbox pattern (gap P0) → Agregar agent proposals/kill switches (gap P0) → Auditoría con hash chain (gap P0) → Go-live piloto (5 clínicas) en Q1 2027.

---

## 📑 Índice

1. [Resumen ejecutivo detallado](#1-resumen-ejecutivo-detallado)
2. [Objetivos y no-objetivos](#2-objetivos-y-no-objetivos)
3. [Principios de ingeniería](#3-principios-de-ingeniería)
4. [Arquitectura de referencia](#4-arquitectura-de-referencia)
5. [Convenciones globales](#5-convenciones-globales)
6. [**Diseño de base de datos por microservicio**](#6-diseño-de-base-de-datos-por-microservicio) (16 servicios)
7. [Diagramas de secuencia](#7-diagramas-de-secuencia) (25 flujos)
8. [SLOs, SLIs y error budgets](#8-slos-slis-y-error-budgets)
9. [Confiabilidad y resiliencia](#9-confiabilidad-y-resiliencia)
10. [Arquitectura de eventos en producción](#10-arquitectura-de-eventos-en-producción)
11. [API standards y versioning](#11-api-standards-y-versioning)
12. [Multi-tenancy production-grade](#12-multi-tenancy-production-grade)
13. [Seguridad production-grade](#13-seguridad-production-grade)
14. [**Data Residency & Cross-Border Transfers**](#14-data-residency--cross-border-transfers) 🆕
15. [Privacidad y cumplimiento Colombia](#15-privacidad-y-cumplimiento-colombia)
16. [**Clinical Validation Process para IA**](#16-clinical-validation-process-para-ia) 🆕
17. [Gobierno de IA en producción](#17-gobierno-de-ia-en-producción)
18. [Observabilidad](#18-observabilidad)
19. [CI/CD production-grade](#19-cicd-production-grade)
20. [Testing production-grade](#20-testing-production-grade)
21. [**Disaster Recovery Plan**](#21-disaster-recovery-plan) 🆕
22. [**Capacity Planning**](#22-capacity-planning) 🆕
23. [**Accessibility (WCAG 2.1 AA)**](#23-accessibility-wcag-21-aa) 🆕
24. [Operación y on-call](#24-operación-y-on-call)
25. [Gobierno de cambios](#25-gobierno-de-cambios)
26. [Sprints atómicos production-ready](#26-sprints-atómicos-production-ready)
27. [Checklists de producción](#27-checklists-de-producción)
28. [KPIs de éxito](#28-kpis-de-éxito)
29. [Riesgos y mitigaciones](#29-riesgos-y-mitigaciones)
30. [**INVIMA Regulatory Analysis**](#30-invima-regulatory-analysis) 🆕
31. [Definición de Production Ready y Go/No-Go](#31-definición-de-production-ready-y-gono-go)
32. [**ADR Log (Architecture Decision Records)**](#32-adr-log) 🆕
33. [Aprobaciones requeridas](#33-aprobaciones-requeridas)

---

## 1. Resumen ejecutivo detallado

Clockee es una plataforma SaaS multi-tenant para clínicas odontológicas en Colombia que combina gestión administrativa completa con agentes de IA supervisados por humanos. El sistema utiliza:

- **Encore.go** para microservicios, RPC tipado, cron jobs, pub/sub y cache
- **Arquitectura orientada a eventos** con outbox transaccional e idempotencia end-to-end
- **Microservicios aislados por base de datos lógica** (schema-per-service)
- **Google ADK Go** para orquestación de agentes de IA con herramientas (tools) auditadas
- **PostgreSQL 14+ gestionado** (una instancia lógica por servicio, particionado donde aplique)
- **Object storage cifrado** (S3-compatible) para documentos, imágenes y evidencias *(pendiente de implementación)*
- **Observabilidad, auditoría append-only con hash chain, y cumplimiento legal colombiano** (Ley 1581/2012, Resolución 3100/2019, normativa DIAN de facturación electrónica, RIPS cuando aplique, INVIMA para dispositivos médicos si aplica)

El sistema cubre 16 dominios: `authentication`, `organizations`, `customers`, `scheduling`, `payments`, `subscriptions`, `agents`, `messaging`, `notifications`, `integrations`, `usage`, `clinical`, `compliance`, `fiscal`, `imaging`, `inventory`.

---

## 2. Objetivos y no-objetivos

### 2.1 Objetivos de producto
1. Reducir fricción operativa en clínicas odontológicas
2. Automatizar procesos administrativos con IA supervisada
3. Asistir documentación clínica sin reemplazar criterio profesional
4. Mejorar facturación, cobranza y trazabilidad
5. Garantizar cumplimiento normativo colombiano
6. Mantener seguridad, privacidad y auditoría completa (WORM/append-only con hash chain)

### 2.2 Objetivos técnicos
1. Alta disponibilidad en flujos críticos (auth, agenda, clínica, facturación)
2. Latencia predecible con SLOs explícitos por operación
3. Consistencia eventual bien gestionada vía outbox + idempotencia
4. Aislamiento estricto por tenant (`organization_id` en cada fila, cada log, cada evento, cada cache key)
5. IA con control humano, evaluación continua y kill switches en múltiples niveles
6. Operación observable, depurable y recuperable (RTO/RPO definidos por componente)

### 2.3 No-objetivos (fuera de alcance v1)
1. Diagnóstico clínico autónomo por IA
2. Prescripción médica/odontológica autónoma por IA
3. Reemplazo del consentimiento informado humano
4. Almacenamiento de PAN completo (PCI Full) — se delega 100% al PSP (tokenización)
5. PACS de grado hospitalario — solo integración con PACS externo
6. Nómina y ERP contable completos
7. Investigación clínica sin módulo específico aprobado por compliance

---

## 3. Principios de ingeniería

### 3.1 Principios de plataforma (FAANG + Zero Trust)

| # | Principio | Aplicación práctica |
|---|---|---|
| 1 | **Safety first** | Seguridad del paciente y privacidad priman sobre velocidad de entrega |
| 2 | **Human-in-the-loop** | La IA propone (`agent_proposals`); el humano decide en acciones clínicas, fiscales y legales |
| 3 | **Zero Trust** | Ningún servicio confía por defecto en otro; auth mTLS/JWT service-to-service |
| 4 | **Least privilege** | Cada servicio, usuario, agente y tool accede solo a lo mínimo necesario (RBAC + tool allowlist) |
| 5 | **Defense in depth** | Controles en red, aplicación, datos, eventos, IA y auditoría — nunca un único punto de control |
| 6 | **Everything fails** | Se diseña asumiendo fallos de red, DB, cache, broker de eventos, LLM y proveedores externos |
| 7 | **Blast radius reduction** | Aislamiento por servicio, por tenant, por feature flag y por agente/tool |
| 8 | **Observability by default** | Logs estructurados, métricas, trazas, auditoría y eventos desde el primer commit |
| 9 | **Idempotency everywhere** | Ningún reintento puede duplicar un efecto de negocio (`idempotency_key` en mutaciones y eventos) |
| 10 | **Progressive delivery** | Feature flags por organización, shadow mode, canary, rollback automático por SLO |

### 3.2 Principios de diseño de código (SOLID aplicado a Go/Encore)

- **S – Single Responsibility:** cada servicio Encore expone un dominio; cada función de negocio hace una cosa
- **O – Open/Closed:** reglas de negocio parametrizables vía políticas de organización (feature flags, `org_settings`)
- **L – Liskov Substitution:** interfaces de integración (`PaymentGateway`, `FiscalProvider`, `LLMProvider`) deben ser intercambiables
- **I – Interface Segregation:** tools de agentes IA exponen contratos mínimos y específicos
- **D – Dependency Inversion:** los servicios dependen de interfaces (`Clock`, `IDGenerator`, `EventPublisher`, `Storage`) inyectadas
- **12-Factor:** config por entorno (Encore secrets), logs a stdout estructurados, procesos stateless, builds inmutables, paridad dev/staging/prod

---

## 4. Arquitectura de referencia

### 4.1 Diagrama de contexto

```mermaid
graph TB
    subgraph Clients["Clientes"]
        WEB[Web App]
        MOBILE[Mobile App]
        WA[WhatsApp/SMS]
    end

    subgraph Edge["Edge / Gateway"]
        GW[API Gateway<br/>Encore Gateway + Rate Limit]
    end

    subgraph Core["Servicios de Dominio"]
        AUTH[authentication]
        ORG[organizations]
        CUST[customers]
        COMP[compliance]
        SCHED[scheduling]
        NOTIF[notifications]
        MSG[messaging]
        CLIN[clinical]
        IMG[imaging]
        INT[integrations]
        INV[inventory]
        PAY[payments]
        FISC[fiscal]
        SUB[subscriptions]
        USAGE[usage]
        AGENTS[agents]
    end

    subgraph Infra["Infraestructura"]
        BUS[(Event Bus<br/>Encore Pub/Sub)]
        DB[(PostgreSQL 14+<br/>schema-per-service)]
        CACHE[(Encore Cache/Redis)]
        STORE[(Object Storage<br/>cifrado)]
        LLM[LLM Provider<br/>Google ADK Go]
    end

    subgraph External["Externos"]
        DIAN[DIAN]
        PSP[PSP/Pasarela]
        LAB[Laboratorios]
        PACS[PACS externo]
    end

    Clients --> GW --> Core
    Core <--> BUS
    Core --> DB
    Core --> CACHE
    Core --> STORE
    AGENTS --> LLM
    INT --> DIAN
    INT --> PSP
    INT --> LAB
    INT --> PACS
    NOTIF --> WA
```

### 4.2 Servicios (16 total)

**Implementados (11):**
```text
authentication · organizations · customers · scheduling · payments · 
subscriptions · agents · messaging · notifications · integrations · usage
```

**Pendientes de DDL (5):**
```text
clinical · compliance · fiscal · imaging · inventory
```

### 4.3 Modelo de comunicación

| Tipo | Uso | Garantía |
|---|---|---|
| RPC síncrono (Encore `api`) | Comandos inmediatos, lecturas autorizadas | Request/response, timeout obligatorio |
| Eventos asíncronos (Encore Pub/Sub) | Hechos de dominio, integración, auditoría, agentes | At-least-once + idempotencia en consumidor |
| Cron jobs (Encore Cron) | Tareas periódicas, reintentos, reconciliación | Lock distribuido, idempotente |
| Cache (Encore Cache) | Lecturas calientes, rate limiting, sesiones cortas | TTL corto, invalidación por evento |
| Object storage | Documentos, consentimientos, imágenes, evidencias | Cifrado at-rest, URLs firmadas de corta duración |

### 4.4 Reglas de aislamiento

1. Cada servicio posee su **propio schema/base lógica** — ningún servicio hace `JOIN` cruzando servicios
2. La comunicación cruzada ocurre solo por: endpoints RPC autorizados, eventos versionados, o vistas materializadas propias alimentadas por eventos (CQRS local)
3. Todo recurso operativo incluye `organization_id` (excepto tablas puramente técnicas: `processed_events`, `outbox_messages`)
4. Todo acceso a datos sensibles (PHI, financieros) queda auditado en `compliance.audit_entries`
5. Las claves foráneas **lógicas** entre servicios (p. ej. `customer_id` en `scheduling`) se validan por RPC o por proyección local, nunca por FK física cruzando bases

---

## 5. Convenciones globales

### 5.1 Naming de eventos

```text
{domain}.{aggregate}.{action}.v{version}
```

Ejemplos: `scheduling.appointment.booked.v1`, `clinical.encounter.completed.v1`, `fiscal.invoice.issued.v1`, `agents.proposal.created.v1`.

### 5.2 Envelope estándar de evento

```json
{
  "event_id": "uuid",
  "event_type": "scheduling.appointment.booked.v1",
  "event_version": 1,
  "occurred_at": "2026-08-07T12:00:00Z",
  "producer": "scheduling",
  "organization_id": "uuid",
  "correlation_id": "uuid",
  "causation_id": "uuid",
  "idempotency_key": "string",
  "actor": { "type": "user|agent|system", "id": "uuid" },
  "data": {},
  "metadata": { "trace_id": "string", "schema_version": "1.0.0" }
}
```

### 5.3 Convenciones de base de datos (todas las tablas de negocio)

Toda tabla de negocio hereda estas columnas base salvo excepción justificada:

```sql
id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
organization_id  UUID NOT NULL,
created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
deleted_at       TIMESTAMPTZ,              -- soft delete
created_by       UUID,                      -- user_id o agent_session_id
updated_by       UUID,
version          INTEGER NOT NULL DEFAULT 1 -- optimistic locking
```

**Reglas:**
- **Soft delete** con `deleted_at` en tablas de negocio (no en append-only)
- Todo índice de búsqueda frecuente incluye `organization_id` como prefijo compuesto
- `CHECK` constraints para máquinas de estado (`status IN (...)`)
- Particionamiento por `organization_id`-hash o por rango de fecha en tablas de alto volumen (`audit_entries`, `usage_events`, `outbox_messages`, `processed_events`, `agent_events`)
- **BRIN indexes** en columnas time-series para scans eficientes
- **GIN indexes** en JSONB y arrays para queries complejas

### 5.4 Errores estándar de API

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "organization_id is required",
    "request_id": "uuid",
    "details": []
  }
}
```

Códigos mínimos: `VALIDATION_ERROR · UNAUTHENTICATED · FORBIDDEN · NOT_FOUND · CONFLICT · RATE_LIMITED · DEPENDENCY_FAILED · INTERNAL_ERROR`.

### 5.5 Idempotencia de mutaciones

- Header/campo `Idempotency-Key` obligatorio en todo POST/PATCH que mute estado con efecto de negocio
- TTL 24h. Respuesta cacheada para la misma key. Conflicto → devuelve el estado actual, no reejecuta efectos

---

## 6. Diseño de base de datos por microservicio

> **Nota:** Los servicios 6.1-6.11 están **ya implementados** según el DDL adjunto. Los servicios 6.12-6.16 están **pendientes de implementación** y su DDL es propuesto en este spec.

### 6.1 `authentication` ✅ (Implementado)

**Service**: `server/authentication/` | **Migration**: `1_authentication.up.sql` (v002)

#### Enums
| Enum Name | Values |
|-----------|--------|
| `auth_user_role` | `user`, `admin`, `super_admin` |
| `auth_provider` | `credentials`, `google`, `github`, `microsoft`, `apple`, `facebook`, `twitter`, `linkedin`, `custom` |
| `device_type` | `desktop`, `mobile`, `tablet`, `unknown` |
| `token_type` | `access`, `refresh` |

#### Tablas principales
- `users` — Core auth identity (OAuth 2.1, MFA, PKCE, rate limiting)
- `accounts` — OAuth accounts connected to users
- `sessions` — OAuth 2.1 session store (JTIs only, raw tokens never persisted)
- `refresh_token_families` — Token family tracking for rotation
- `token_hashes` — SHA-256 of each refresh token (single-use enforcement)
- `revoked_tokens` — Revoked token log
- `pkce_challenges` — PKCE challenge storage
- `password_resets` — Password reset tokens
- `two_factor` — TOTP secrets and backup codes
- `verifications` — Email/phone verification tokens
- `trusted_devices` — Trusted device fingerprints
- `login_attempts` — Login attempt tracking (progressive lockout)
- `api_keys` — Service account API keys
- `security_events` — Security event log (30+ event types)
- `rate_limit_buckets` — Sliding window rate limiting

#### Funciones clave
- `auth_record_failed_login()` — Progressive lockout
- `auth_detect_token_reuse()` — OAuth 2.1 token reuse detection
- `auth_check_rate_limit()` — Sliding-window rate limit

#### SLO
- Login exitoso: 99.95%
- Latencia p95: < 300ms
- Latencia p99: < 800ms

---

### 6.2 `organizations` ✅ (Implementado)

**Service**: `server/organizations/` | **Migration**: `1_organizations.up.sql` (v002)

#### Enums
| Enum Name | Values |
|-----------|--------|
| `org_status` | `onboarding`, `trial`, `active`, `suspended`, `churned` |
| `org_plan` | `free`, `starter`, `growth`, `business`, `enterprise`, `white_label` |
| `member_role` | `owner`, `admin`, `manager`, `member`, `viewer` |
| `invitation_status` | `pending`, `accepted`, `declined`, `expired`, `cancelled` |

#### Tablas principales
- `organizations` — Top-level multi-tenant entity (isolation by organization_id)
- `members` — Organization membership with RBAC
- `invitations` — Invitation tracking with token hash
- `feature_flags` — Global platform feature flags
- `organization_feature_flags` — Per-organization flag overrides
- `api_keys` — Organization-scoped API keys
- `webhooks` — Outbound webhook configuration
- `webhook_deliveries` — Partitioned delivery log (RANGE by created_at)
- `audit_logs` — Partitioned audit trail (RANGE by created_at)

#### Funciones clave
- `org_current_uid()` — Gets user UUID from transaction context
- `org_is_privileged()` — Checks privileged role
- `org_user_org_ids(p_user_id)` — Anti-recursion function for RLS
- `org_create_monthly_partitions()` — Creates monthly partition tables

#### SLO
- Lecturas de configuración: 99.95%
- Escrituras administrativas: 99.9%

---

### 6.3 `customers` ✅ (Implementado)

**Service**: `server/customers/` | **Migrations**: `1_customers.up.sql` (v001), `2_customer_memberships.up.sql` (v002)

#### Enums
| Enum Name | Values |
|-----------|--------|
| `customer_segment` | `new`, `returning`, `vip`, `at_risk`, `churned`, `prospect` |
| `customer_gender` | `male`, `female`, `non_binary`, `prefer_not_to_say`, `other` |
| `note_visibility` | `public`, `internal` |
| `opt_out_type` | `all`, `marketing`, `transactional`, `reminders`, `ai_messages` |
| `opt_out_channel` | `email`, `sms`, `whatsapp`, `push`, `in_app` |
| `referral_status` | `pending`, `completed`, `paid`, `void` |
| `loyalty_tx_type` | `earn`, `redeem`, `adjust`, `expire` |

#### Tablas principales
- `customers` — Core CRM entity (one record per organization, email)
- `customer_notes` — Internal/public notes per customer
- `client_portal_tokens` — Client portal access tokens
- `message_opt_outs` — GDPR/LGPD/TCPA compliance
- `loyalty_ledger` — Append-only loyalty point ledger
- `referrals` — Referral tracking
- `customer_tag_catalog` — Tag definitions
- `customer_tag_assignments` — Tag assignments (PK: customer_id, tag_id)
- `customer_memberships` — Recurring memberships
- `customer_packages` — Prepaid session bundles

#### Funciones clave
- `cust_refresh_segment()` — Recalculates segment based on bookings
- `cust_record_loyalty()` — Atomic loyalty transaction
- `cust_is_opted_out()` — Checks opt-out status

#### SLO
- Búsqueda de pacientes: 99.9%
- Latencia p95: < 400ms

---

### 6.4 `scheduling` ✅ (Implementado)

**Service**: `server/scheduling/` | **Migrations**: `1_scheduling.up.sql`, `2_scheduling.up.sql`, `3_meeting_polls.up.sql`, `4_promo_codes.up.sql`

#### Enums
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

#### Tablas principales
- `locations` — Physical or virtual service locations
- `service_categories` — Service grouping categories
- `services` — Bookable services with pricing, duration, buffers
- `resources` — Rooms, equipment, vehicles
- `staff` — Service providers with availability
- `staff_locations` — Many-to-many staff ↔ locations
- `service_staff` — Many-to-many services ↔ staff
- `service_locations` — Many-to-many services ↔ locations
- `service_resources` — Many-to-many services ↔ resources
- `staff_pools` — Staff assignment pools with strategy
- `staff_pool_members` — Pool membership with priority/skills
- `staff_assignment_state` — Round-robin continuity tracking
- `availabilities` — Weekly recurring availability slots
- `availability_exceptions` — Date-specific overrides
- `booking_pages` — Public-facing scheduling pages
- `booking_page_services` — Service selection per page
- `booking_page_staff` — Staff selection per page
- `appointments` — Core booking entity
- `appointment_resources` — Multi-resource allocation
- `appointment_history` — Immutable audit trail
- `group_appointments` — Group class settings
- `appointment_attendees` — Individual attendees
- `recurring_patterns` — Recurring appointment config
- `waitlist_entries` — Customer waitlist
- `queue_entries` — Walk-in virtual queue
- `business_rules` — Automation rules for booking policies
- `forms` — Custom intake/checkout forms
- `form_assignments` — Form ↔ service assignments
- `form_submissions` — Form responses
- `meeting_polls` — Doodle-style meeting polls
- `meeting_poll_options` — Poll time options
- `meeting_poll_participants` — Poll participants
- `meeting_poll_votes` — Poll votes
- `promo_codes` — Discount codes
- `reviews` — Customer reviews
- `service_business_rules` — Service ↔ business rule junction

#### Funciones clave
- `sched_generate_confirmation_code()` — 8-char uppercase code
- `sched_check_appointment_conflicts()` — Overlap detection
- `sched_log_appointment_history()` — Status change logging
- `sched_check_group_capacity()` — Group capacity enforcement
- `sched_create_default_availability()` — Mon-Fri 9-5 default
- `sched_assign_staff_round_robin()` — Round-robin assignment

#### SLO
- Booking success: 99.9%
- Latencia p95 search slots: < 700ms
- Latencia p95 book: < 600ms

---

### 6.5 `payments` ✅ (Implementado)

**Service**: `server/payments/` | **Migration**: `1_payments.up.sql`

#### Enums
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

#### Tablas principales
- `payment_methods` — Stored payment methods (no PAN, tokenized via PSP)
- `orders` — POS / multi-item basket orders
- `order_items` — Line items (references domain entities by ID only)
- `payments` — Core payment transactions with Stripe linkage
- `refunds` — Refund tracking
- `platform_transactions` — Fee split / Stripe Connect transfer ledger
- `payouts` — Organization bank payouts
- `invoices` — Invoice tracking (draft/sent/paid/overdue/void/refunded)
- `gift_cards` — Gift card balances
- `promo_codes` — Discount codes
- `promo_code_usage` — Redemption tracking
- `stripe_events` — Idempotency store for Stripe webhooks
- `business_rules` — Cancellation, no-show, reschedule, deposit, late arrival policies

#### Funciones clave
- `pay_validate_promo_code()` — Atomic promo validation with row-level locking
- `pay_check_refund_total()` — Validates total refunds don't exceed payment
- `pay_revenue_summary()` — Aggregated revenue metrics

#### SLO
- Procesamiento de pago: 99.9%
- Latencia p95 confirmación: < 2s

---

### 6.6 `subscriptions` ✅ (Implementado)

**Service**: `server/subscriptions/` | **Migrations**: `1_subscriptions.up.sql`, `2_promo_codes.up.sql`

#### Enums
| Enum Name | Values |
|-----------|--------|
| `subscription_status` | `active`, `trialing`, `past_due`, `canceled`, `unpaid`, `incomplete`, `incomplete_expired`, `paused` |
| `billing_cycle` | `monthly`, `yearly`, `weekly`, `daily` |
| `package_type` | `sessions`, `time_based`, `unlimited` |
| `package_status` | `active`, `expired`, `cancelled`, `completed`, `paused`, `exhausted` |
| `membership_status` | `active`, `paused`, `cancelled`, `expired`, `pending` |
| `membership_benefit_type` | `unlimited_bookings`, `discounted_bookings`, `priority_booking`, `free_services`, `credits`, `custom` |

#### Tablas principales
- `plans` — Billing plans/products mapped to Stripe
- `plan_features` — Keyed feature limits per plan (int or boolean)
- `subscriptions` — Organization → plan subscriptions with Stripe linkage
- `subscription_events` — Idempotent webhook/event log
- `usage_metrics` — Sliding-window usage counters per org
- `packages` — Prepaid session bundle definitions
- `customer_packages` — Purchased package instances
- `package_usage` — Appointment-to-package redemption ledger
- `memberships` — Recurring customer membership definitions
- `membership_benefits` — Membership benefit definitions
- `customer_memberships` — Customer ↔ membership instances
- `promo_codes` — Discount codes
- `promo_code_redemptions` — Redemption tracking

#### Funciones clave
- `subs_increment_usage()` — Upserts and increments usage atomically
- `subs_check_plan_limit()` — Checks usage vs plan limit
- `subs_validate_transition()` — Prevents invalid status transitions
- `subs_check_package_balance()` — Enforces balance, auto-completes exhausted packages
- `subs_get_active_subscription()` — Returns current active/trialing subscription

#### SLO
- Renovación de suscripción: 99.9%
- Latencia p95 check usage: < 200ms

---

### 6.7 `agents` ✅ (Implementado, con gaps P0 a agregar)

**Service**: `server/agents/` | **Migration**: `1_agents.up.sql`

#### Enums
| Enum Name | Values |
|-----------|--------|
| `agent_status` | `active`, `paused`, `training`, `error`, `archived` |
| `agent_type` | `booking`, `support`, `followup`, `reminder`, `upsell`, `review_request`, `onboarding`, `custom` |
| `ai_provider` | `openai`, `anthropic`, `google`, `mistral`, `cohere`, `custom` |
| `knowledge_source_type` | `text`, `url`, `file`, `faq`, `manual`, `database`, `api_endpoint` |
| `knowledge_source_status` | `uploaded`, `processing`, `ready`, `failed`, `outdated` |
| `fallback_condition` | `low_confidence`, `unknown_intent`, `multiple_intents`, `error`, `timeout`, `max_turns_exceeded`, `blocked_content` |
| `fallback_action` | `escalate`, `use_template`, `request_clarification`, `end_conversation`, `retry`, `transfer_to_agent` |

#### Tablas principales (existentes)
- `agents` — Authoritative configuration store for AI agents
- `agent_versions` — Immutable config snapshots per version
- `knowledge_sources` — Knowledge base entries
- `agent_knowledge_sources` — Many-to-many agent ↔ knowledge sources
- `conversation_flows` — Deterministic script-based conversation flows
- `agent_response_templates` — Canned/templated replies per intent
- `agent_fallback_rules` — Fallback rules per agent
- `agent_training_data` — Human-corrected Q&A pairs
- `agent_performance_metrics` — Daily aggregated metrics
- `agent_channel_routing` — Channel-specific agent routing

#### 🆕 Tablas a agregar (Gap P0 — Agent Governance)

```sql
-- Agent proposals (human-in-the-loop)
CREATE TABLE agent_proposals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  session_id        UUID NOT NULL REFERENCES agent_sessions(id),
  proposal_type     TEXT NOT NULL,  -- create_appointment, issue_invoice, adjust_stock
  risk_level        TEXT NOT NULL CHECK (risk_level IN ('low','medium','high','critical')),
  payload           JSONB NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','auto_approved','approved','rejected','expired','executed','execution_failed')),
  reviewed_by       UUID,
  reviewed_at       TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ NOT NULL,
  executed_at       TIMESTAMPTZ,
  execution_result  JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_proposals_pending ON agent_proposals (organization_id, status) WHERE status = 'pending';

-- Kill switches (multi-level)
CREATE TABLE kill_switches (
  scope             TEXT PRIMARY KEY,  -- global | agent:{type} | org:{id} | tool:{name}
  is_active         BOOLEAN NOT NULL DEFAULT false,
  activated_by      UUID,
  reason            TEXT,
  activated_at      TIMESTAMPTZ
);

-- Prompt registry (version control)
CREATE TABLE prompt_registry (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_type        TEXT NOT NULL,
  version           INTEGER NOT NULL,
  purpose           TEXT NOT NULL,
  content           TEXT NOT NULL,
  owner             TEXT NOT NULL,
  risk_level        TEXT NOT NULL,
  approved_at       TIMESTAMPTZ,
  rollback_version  INTEGER,
  UNIQUE (agent_type, version)
);

-- Agent sessions (execution tracking)
CREATE TABLE agent_sessions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  agent_type        TEXT NOT NULL,
  user_id           UUID,
  conversation_id   UUID,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','failed','killed')),
  token_usage       INTEGER NOT NULL DEFAULT 0,
  cost_cents        BIGINT NOT NULL DEFAULT 0,
  started_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at          TIMESTAMPTZ
);
CREATE INDEX idx_agent_sessions_org ON agent_sessions (organization_id, agent_type, started_at DESC);

-- Agent tool calls (audit trail)
CREATE TABLE agent_tool_calls (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        UUID NOT NULL REFERENCES agent_sessions(id),
  organization_id   UUID NOT NULL,
  tool_name         TEXT NOT NULL,
  input_summary     JSONB NOT NULL,
  output_summary    JSONB,
  status            TEXT NOT NULL CHECK (status IN ('success','failed','blocked_by_guardrail')),
  latency_ms        INTEGER,
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Guardrail triggers
CREATE TABLE guardrail_triggers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  session_id        UUID REFERENCES agent_sessions(id),
  guardrail_type    TEXT NOT NULL,  -- prompt_injection, urgency, out_of_scope_diagnosis, tenant_violation
  action_taken      TEXT NOT NULL CHECK (action_taken IN ('blocked','escalated','logged')),
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Agent evals
CREATE TABLE agent_evals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_type        TEXT NOT NULL,
  prompt_version    INTEGER NOT NULL,
  eval_suite        TEXT NOT NULL,
  pass_rate         NUMERIC(5,2) NOT NULL,
  run_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### Funciones clave (existentes)
- `agents_snapshot_on_update()` — Bumps version on config change
- `agents_resolve_for_channel()` — Resolves best agent for org+channel
- `agents_track_template_use()` — Increments use_count
- `agents_flag_stale_sources()` — Marks outdated knowledge sources

#### SLO
- Inicio de sesión agente: 99.5%
- Respuesta simple p95: < 3s
- Propuesta estructurada válida: 99%

---

### 6.8 `messaging` ✅ (Implementado)

**Service**: `server/messaging/` | **Migration**: `1_messaging.up.sql`

#### Tablas principales
- `agents` — Lightweight agent reference for messaging context
- `knowledge_sources` — Knowledge base entries
- `agent_knowledge_sources` — Agent ↔ knowledge source junction
- `conversation_flows` — Deterministic conversation flows
- `conversations` — Omnichannel conversation threads with AI state
- `messages` — High-volume message store with AI metadata
- `ai_booking_sessions` — Multi-step booking FSM managed by AI
- `ai_tool_calls` — Append-only audit log for AI tool/function calls
- `ai_fallback_rules` — Fallback rules
- `ai_agent_metrics` — Daily aggregated metrics

#### SLO
- Entrega de mensajes: 99.5%
- Latencia p95 respuesta IA: < 3s

---

### 6.9 `notifications` ✅ (Implementado)

**Service**: `server/notifications/` | **Migration**: `1_notifications.up.sql`

#### Tablas principales
- `communication_templates` — Reusable notification templates
- `notification_preferences` — Per-entity notification preferences
- `notification_schedules` — Queued future notification sends
- `notifications` — In-app notification feed
- `notification_log` — Partitioned append-only delivery log (RANGE by sent_at)
- `push_device_tokens` — FCM/APNs device tokens

#### SLO
- Entrega transaccional crítica: 99.5%
- Latencia p95 procesamiento: < 5s

---

### 6.10 `integrations` ✅ (Implementado)

**Service**: `server/integrations/` | **Migration**: `1_integrations.up.sql`

#### Tablas principales
- `integrations` — Third-party integration registry with encrypted tokens
- `integration_sync_logs` — Sync history
- `calendar_connections` — Calendar integration connections
- `calendar_events` — Calendar events (synced from external)
- `social_channel_configs` — WhatsApp Business, Instagram, Telegram configs
- `whatsapp_templates` — Meta WhatsApp message templates with approval workflow
- `video_meeting_configs` — Video meeting provider configs

#### SLO
- Webhooks válidos procesados: 99.5%
- Sync p95: < 2 min para no críticos

---

### 6.11 `usage` ✅ (Implementado)

**Service**: `server/usage/` | **Migrations**: `1_usage.up.sql`, `2_usage_metrics.up.sql`

#### Tablas principales
- `analytics_events` — Append-only event stream partitioned monthly
- `daily_metrics` — Materialized KPI snapshots per org/location/staff/service
- `ai_booking_analytics` — AI booking funnel metrics
- `audit_logs` — Compliance-grade audit trail (partitioned monthly)
- `service_health_snapshots` — Time-series monitoring data
- `feature_usage` — Feature usage tracking
- `usage_metrics` — Subscription usage tracking for metered billing

#### SLO
- Registro de uso: 99.95%
- Agregación diaria: 99.9%

---

### 6.12 `clinical` 🆕 (Pendiente de implementación)

**Service**: `server/clinical/` | **Migration**: `1_clinical.up.sql` (v001 — scaffold only)

**Misión:** historia clínica odontológica, encuentros, odontograma, tratamientos, recetas, eventos adversos, bioseguridad, esterilización.

#### Enums

```sql
CREATE TYPE encounter_status AS ENUM ('open','completed','locked','amended');
CREATE TYPE finding_type AS ENUM ('caries','absent','restored','sealant','crown','implant','bridge','partial_denture','complete_denture','periodontal_disease','gingivitis','fracture','wear','hypoplasia','fluorosis','other');
CREATE TYPE procedure_status AS ENUM ('planned','in_progress','completed','cancelled');
CREATE TYPE sterilization_status AS ENUM ('pending','in_progress','completed','failed');
CREATE TYPE adverse_event_severity AS ENUM ('mild','moderate','severe','critical');
```

#### Tablas

```sql
-- Historia clínica principal (one per patient per org)
CREATE TABLE clinical_records (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,  -- FK* customers.persons
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','merged')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE (organization_id, patient_person_id) WHERE deleted_at IS NULL
);
CREATE INDEX idx_clinical_records_patient ON clinical_records (organization_id, patient_person_id, created_at DESC);

-- Encuentros clínicos (consultas, procedimientos)
CREATE TABLE encounters (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  clinical_record_id UUID NOT NULL REFERENCES clinical_records(id),
  patient_person_id UUID NOT NULL,
  practitioner_id   UUID NOT NULL,
  appointment_id    UUID,  -- FK* scheduling.appointments
  status            encounter_status NOT NULL DEFAULT 'open',
  chief_complaint   TEXT,
  opened_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at         TIMESTAMPTZ,
  locked_at         TIMESTAMPTZ,  -- inmutable tras cierre + N días (política)
  version           INTEGER NOT NULL DEFAULT 1,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);
CREATE INDEX idx_encounters_patient ON encounters (organization_id, patient_person_id, opened_at DESC);
CREATE INDEX idx_encounters_practitioner ON encounters (practitioner_id, status);

-- Notas clínicas (versionadas, nunca UPDATE destructivo)
CREATE TABLE clinical_notes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  encounter_id      UUID NOT NULL REFERENCES encounters(id),
  organization_id   UUID NOT NULL,
  author_id         UUID NOT NULL,
  author_type       TEXT NOT NULL DEFAULT 'practitioner' CHECK (author_type IN ('practitioner','agent_draft','assistant')),
  content           TEXT NOT NULL,
  is_signed         BOOLEAN NOT NULL DEFAULT false,
  signed_at         TIMESTAMPTZ,
  version           INTEGER NOT NULL DEFAULT 1,
  supersedes_note_id UUID REFERENCES clinical_notes(id),  -- versionado
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notes_encounter ON clinical_notes (encounter_id, version DESC);

-- Odontograma (FDI notation)
CREATE TABLE odontogram_entries (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  encounter_id      UUID REFERENCES encounters(id),
  tooth_code        TEXT NOT NULL,  -- FDI: 11, 12, ..., 48
  surface           TEXT,  -- M (mesial), D (distal), O (oclusal), B (bucal), L (lingual)
  finding           finding_type NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','resolved','superseded')),
  recorded_by       UUID NOT NULL,
  recorded_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);
CREATE INDEX idx_odonto_patient ON odontogram_entries (organization_id, patient_person_id, tooth_code);

-- Planes de tratamiento
CREATE TABLE treatment_plans (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  encounter_id      UUID REFERENCES encounters(id),
  status            TEXT NOT NULL DEFAULT 'proposed'
                       CHECK (status IN ('proposed','consented','in_progress','completed','cancelled')),
  consent_id        UUID,  -- FK* compliance.consents
  total_amount_cents BIGINT NOT NULL DEFAULT 0,
  created_by        UUID NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

-- Procedimientos del plan de tratamiento
CREATE TABLE treatment_procedures (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  treatment_plan_id UUID NOT NULL REFERENCES treatment_plans(id),
  organization_id   UUID NOT NULL,
  cups_code         TEXT,  -- código CUPS colombiano
  tooth_code        TEXT,
  status            procedure_status NOT NULL DEFAULT 'planned',
  performed_by      UUID,
  performed_at      TIMESTAMPTZ,
  lot_reference_id  UUID,  -- FK* inventory.stock_movements
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

-- Recetas médicas/odontológicas
CREATE TABLE prescriptions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  encounter_id      UUID REFERENCES encounters(id),
  patient_person_id UUID NOT NULL,
  prescribed_by     UUID NOT NULL,
  medication_name   TEXT NOT NULL,
  dosage            TEXT NOT NULL,
  frequency         TEXT NOT NULL,
  duration_days     INTEGER,
  instructions      TEXT,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','dispensed','cancelled','expired')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

-- Eventos adversos
CREATE TABLE adverse_events (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  encounter_id      UUID REFERENCES encounters(id),
  severity          adverse_event_severity NOT NULL,
  description       TEXT NOT NULL,
  reported_by       UUID NOT NULL,
  reported_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at       TIMESTAMPTZ,
  resolution_notes  TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ciclos de esterilización (bioseguridad)
CREATE TABLE sterilization_cycles (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  location_id       UUID NOT NULL,
  autoclave_id      TEXT NOT NULL,
  cycle_number      TEXT NOT NULL,
  status            sterilization_status NOT NULL DEFAULT 'pending',
  started_at        TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,
  temperature_c     NUMERIC(5,2),
  pressure_bar      NUMERIC(5,2),
  duration_minutes  INTEGER,
  operator_id       UUID,
  biological_indicator_passed BOOLEAN,
  chemical_indicator_passed BOOLEAN,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sterilization_location ON sterilization_cycles (organization_id, location_id, completed_at DESC);

-- Log de acceso a historia clínica (incluye break-glass)
CREATE TABLE clinical_access_log (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  accessed_by       UUID NOT NULL,
  access_kind       TEXT NOT NULL CHECK (access_kind IN ('view','edit','break_glass')),
  break_glass_reason TEXT,
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now()
) PARTITION BY RANGE (occurred_at);
CREATE INDEX idx_clinical_access_patient ON clinical_access_log (organization_id, patient_person_id, occurred_at DESC);

-- Outbox para eventos (GAP P0 — agregar a todos los servicios)
CREATE TABLE outbox_messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type    TEXT NOT NULL,
  aggregate_id      UUID NOT NULL,
  event_type        TEXT NOT NULL,
  payload           JSONB NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','failed')),
  attempts          INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at      TIMESTAMPTZ
);
CREATE INDEX idx_outbox_pending ON outbox_messages (status, created_at) WHERE status = 'pending';
```

**Eventos emitidos:** `clinical.encounter.opened.v1`, `clinical.encounter.completed.v1`, `clinical.note.signed.v1`, `clinical.treatment_plan.consented.v1`, `clinical.adverse_event.reported.v1`, `clinical.sterilization_cycle.completed.v1`.

**Controles críticos:**
- RBAC por rol clínico
- Versionado de notas (nunca UPDATE destructivo, siempre `supersedes_note_id`)
- Bloqueo de edición tras cierre (`locked_at`) salvo enmienda auditada
- `clinical_access_log` obligatorio en cada lectura, incluyendo break-glass
- Eventos nunca incluyen contenido clínico completo — solo metadata

**SLO:**
- Disponibilidad lectura: 99.95%
- Escritura: 99.9%
- Latencia p95 lectura: < 400ms

---

### 6.13 `compliance` 🆕 (Pendiente de implementación)

**Misión:** consentimientos, auditoría global con hash chain, derechos ARCO, PQRS, retención, legal holds.

```sql
CREATE TYPE consent_status AS ENUM ('granted','revoked','expired');
CREATE TYPE arco_request_type AS ENUM ('access','rectification','cancellation','opposition');
CREATE TYPE arco_status AS ENUM ('received','identity_verified','in_progress','resolved','rejected');

-- Plantillas de consentimiento (versionadas)
CREATE TABLE consent_templates (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  purpose           TEXT NOT NULL,  -- data_processing, clinical, teledentistry, imaging, marketing, ai_use, recording
  version           INTEGER NOT NULL,
  body_markdown     TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','retired')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE (organization_id, purpose, version)
);

-- Consentimientos otorgados
CREATE TABLE consents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  subject_person_id UUID NOT NULL,  -- FK* customers.persons
  template_id       UUID NOT NULL REFERENCES consent_templates(id),
  granted_by_person_id UUID NOT NULL,  -- paciente o acudiente
  status            consent_status NOT NULL DEFAULT 'granted',
  evidence_uri      TEXT,  -- object storage (firma, doc)
  granted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at        TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_consents_subject ON consents (organization_id, subject_person_id, status);

-- Auditoría global APPEND-ONLY con hash chain (tamper detection)
CREATE TABLE audit_entries (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  actor_type        TEXT NOT NULL CHECK (actor_type IN ('user','agent','system')),
  actor_id          UUID,
  action            TEXT NOT NULL,  -- e.g. clinical.record.viewed
  resource_type     TEXT NOT NULL,
  resource_id       UUID,
  request_id        TEXT,
  ip_address        INET,
  metadata          JSONB NOT NULL DEFAULT '{}',
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  previous_hash     TEXT,  -- SHA-256 del entry anterior (hash chain)
  entry_hash        TEXT NOT NULL  -- SHA-256(id || occurred_at || action || previous_hash)
) PARTITION BY RANGE (occurred_at);
-- REGLA CRÍTICA: tabla APPEND-ONLY. Sin UPDATE/DELETE a nivel de aplicación.
-- Se revoca privilegio UPDATE/DELETE al rol de aplicación; solo INSERT.
CREATE INDEX idx_audit_org_time ON audit_entries (organization_id, occurred_at DESC);
CREATE INDEX idx_audit_resource ON audit_entries (organization_id, resource_type, resource_id);

-- Derechos ARCO
CREATE TABLE arco_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  subject_person_id UUID NOT NULL,
  request_type      arco_request_type NOT NULL,
  status            arco_status NOT NULL DEFAULT 'received',
  identity_verified_at TIMESTAMPTZ,
  resolution_notes  TEXT,
  due_at            TIMESTAMPTZ NOT NULL,  -- SLA legal (2 días hábiles en Colombia)
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Legal holds (preservación de datos por litigio/investigación)
CREATE TABLE legal_holds (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  resource_type     TEXT NOT NULL,
  resource_id       UUID NOT NULL,
  reason            TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','released')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_at       TIMESTAMPTZ,
  released_by       UUID
);

-- Políticas de retención
CREATE TABLE retention_policies (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID,  -- NULL = política de plataforma
  resource_type     TEXT NOT NULL,
  retention_days    INTEGER NOT NULL,
  legal_basis       TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, resource_type)
);

-- PQRS (Peticiones, Quejas, Reclamos, Sugerencias)
CREATE TABLE pqrs_cases (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  subject_person_id UUID NOT NULL,
  case_type         TEXT NOT NULL CHECK (case_type IN ('petition','complaint','claim','suggestion')),
  status            TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received','in_progress','resolved','closed')),
  description       TEXT NOT NULL,
  resolution_notes  TEXT,
  due_at            TIMESTAMPTZ NOT NULL,  -- 15 días hábiles en Colombia
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Eventos emitidos:** `compliance.consent.granted.v1`, `compliance.consent.revoked.v1`, `compliance.arco.received.v1`, `compliance.arco.resolved.v1`, `compliance.legal_hold.created.v1`, `compliance.pqrs.created.v1`.

**Regla crítica:** `audit_entries` es append-only a nivel de privilegios de base de datos. Hash chain para tamper detection.

**SLO:**
- Registro de auditoría: 99.99%
- Consulta de consentimientos: 99.95%

---

### 6.14 `fiscal` 🆕 (Pendiente de implementación)

**Misión:** facturación electrónica DIAN, notas crédito/débito, validación fiscal, RIPS.

```sql
CREATE TYPE invoice_status AS ENUM ('draft','validating','validated','issued','rejected','contingency','cancelled');
CREATE TYPE dian_transmission_status AS ENUM ('pending','sent','failed_permanent');

-- Secuencias de facturación (resolución DIAN)
CREATE TABLE invoice_sequences (
  organization_id   UUID NOT NULL,
  resolution_number TEXT NOT NULL,
  prefix            TEXT NOT NULL,
  next_number       BIGINT NOT NULL DEFAULT 1,
  valid_from        DATE NOT NULL,
  valid_until       DATE NOT NULL,
  PRIMARY KEY (organization_id, resolution_number)
);

-- Facturas electrónicas
CREATE TABLE invoices (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  sequence_number   BIGINT,
  full_number       TEXT,  -- prefix + sequence_number
  status            invoice_status NOT NULL DEFAULT 'draft',
  subtotal_cents    BIGINT NOT NULL,
  tax_cents         BIGINT NOT NULL DEFAULT 0,
  total_cents       BIGINT NOT NULL,
  dian_cufe         TEXT,  -- código único de facturación electrónica
  dian_response     JSONB,
  idempotency_key   TEXT NOT NULL,
  issued_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE (organization_id, idempotency_key)
);
CREATE INDEX idx_invoices_status ON invoices (organization_id, status);

-- Líneas de factura
CREATE TABLE invoice_lines (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id        UUID NOT NULL REFERENCES invoices(id),
  organization_id   UUID NOT NULL,
  description       TEXT NOT NULL,
  cups_code         TEXT,
  quantity          NUMERIC(12,2) NOT NULL DEFAULT 1,
  unit_price_cents  BIGINT NOT NULL,
  line_total_cents  BIGINT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Notas crédito
CREATE TABLE credit_notes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  invoice_id        UUID NOT NULL REFERENCES invoices(id),
  reason            TEXT NOT NULL,
  amount_cents      BIGINT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','rejected')),
  dian_response     JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cola de transmisión DIAN (con contingencia)
CREATE TABLE dian_transmission_queue (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  invoice_id        UUID NOT NULL REFERENCES invoices(id),
  attempts          INTEGER NOT NULL DEFAULT 0,
  next_attempt_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error        TEXT,
  status            dian_transmission_status NOT NULL DEFAULT 'pending',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_dian_queue_pending ON dian_transmission_queue (status, next_attempt_at) WHERE status = 'pending';

-- Reportes RIPS
CREATE TABLE rips_reports (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  period_start      DATE NOT NULL,
  period_end        DATE NOT NULL,
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','validated','submitted','acknowledged','rejected')),
  file_uri          TEXT,
  ack_reference     TEXT,
  approved_by       UUID,  -- aprobación humana obligatoria
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Degradación DIAN caída:** `invoice.status = 'validating'` → encolada en `dian_transmission_queue` → reintento con backoff → nunca se pierde la factura.

**Eventos emitidos:** `fiscal.invoice.issued.v1`, `fiscal.invoice.rejected.v1`, `fiscal.invoice.contingency.v1`, `fiscal.credit_note.issued.v1`, `fiscal.rips.submitted.v1`.

**SLO:**
- Validación de factura: 99.9%
- Emisión asíncrona: 99.5%

---

### 6.15 `imaging` 🆕 (Pendiente de implementación)

**Misión:** órdenes, estudios, calidad técnica y reportes de imagenología.

```sql
CREATE TYPE imaging_order_status AS ENUM ('ordered','scheduled','captured','reported','cancelled');
CREATE TYPE technical_quality AS ENUM ('acceptable','repeat_required');

-- Órdenes de imagen
CREATE TABLE imaging_orders (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  patient_person_id UUID NOT NULL,
  ordered_by        UUID NOT NULL,
  encounter_id      UUID,
  study_type        TEXT NOT NULL,  -- periapical, panorámica, CBCT
  justification     TEXT NOT NULL,  -- obligatorio (protección radiológica)
  status            imaging_order_status NOT NULL DEFAULT 'ordered',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ
);

-- Estudios capturados
CREATE TABLE imaging_studies (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES imaging_orders(id),
  organization_id   UUID NOT NULL,
  storage_uri       TEXT NOT NULL,  -- object storage cifrado; NUNCA en eventos
  checksum_sha256   TEXT NOT NULL,
  technical_quality technical_quality,
  captured_by       UUID,
  captured_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reportes de imagen
CREATE TABLE imaging_reports (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  study_id          UUID NOT NULL REFERENCES imaging_studies(id),
  organization_id   UUID NOT NULL,
  reported_by       UUID NOT NULL,
  findings          TEXT NOT NULL,
  signed_at         TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Eventos emitidos:** `imaging.order.created.v1`, `imaging.study.captured.v1`, `imaging.report.signed.v1` (payload solo con `study_id`/metadata; nunca binarios ni `storage_uri` firmada sin expiración).

**SLO:**
- Órdenes creadas: 99.9%
- Metadata registrada: 99.9%

---

### 6.16 `inventory` 🆕 (Pendiente de implementación)

**Misión:** items, lotes, stock, vencimientos, compras y trazabilidad.

```sql
CREATE TYPE item_category AS ENUM ('consumable','instrument','medication','biosafety');
CREATE TYPE lot_status AS ENUM ('active','expired','recalled','depleted');
CREATE TYPE movement_type AS ENUM ('receipt','consumption','adjustment','transfer','discard');

-- Items (insumos, medicamentos, dispositivos)
CREATE TABLE items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  sku               TEXT NOT NULL,
  name              TEXT NOT NULL,
  category          item_category NOT NULL,
  reorder_point     NUMERIC(12,2) NOT NULL DEFAULT 0,
  requires_lot      BOOLEAN NOT NULL DEFAULT false,
  requires_expiry   BOOLEAN NOT NULL DEFAULT false,
  storage_conditions TEXT,
  invima_record     TEXT,  -- registro INVIMA si aplica
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ,
  UNIQUE (organization_id, sku)
);

-- Lotes
CREATE TABLE lots (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  item_id           UUID NOT NULL REFERENCES items(id),
  lot_number        TEXT NOT NULL,
  expires_at        DATE NOT NULL,
  status            lot_status NOT NULL DEFAULT 'active',
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, item_id, lot_number)
);
CREATE INDEX idx_lots_expiry ON lots (organization_id, expires_at) WHERE status = 'active';

-- Niveles de stock por ubicación
CREATE TABLE stock_levels (
  organization_id   UUID NOT NULL,
  location_id       UUID NOT NULL,
  item_id           UUID NOT NULL REFERENCES items(id),
  quantity_on_hand  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (location_id, item_id)
);

-- Movimientos de stock (trazabilidad completa)
CREATE TABLE stock_movements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  location_id       UUID NOT NULL,
  item_id           UUID NOT NULL REFERENCES items(id),
  lot_id            UUID REFERENCES lots(id),
  movement_type     movement_type NOT NULL,
  quantity          NUMERIC(12,2) NOT NULL,
  reference_type    TEXT,  -- treatment_procedure, purchase_order
  reference_id      UUID,
  idempotency_key   TEXT NOT NULL,
  performed_by      UUID,
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, idempotency_key)
);
CREATE INDEX idx_movements_item ON stock_movements (organization_id, item_id, occurred_at DESC);

-- Órdenes de compra
CREATE TABLE purchase_orders (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL,
  supplier_id       UUID,
  status            TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','ordered','received','cancelled')),
  total_cents       BIGINT NOT NULL DEFAULT 0,
  created_by        UUID,
  approved_by       UUID,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Regla crítica:** un movimiento de `consumption` sobre un lote con `status='expired'` o `'recalled'` debe ser **rechazado** a nivel de aplicación antes de tocar `stock_levels`.

**Eventos emitidos:** `inventory.lot.received.v1`, `inventory.lot.expired.v1`, `inventory.stock.consumed.v1`, `inventory.stock.low.v1`.

**SLO:**
- Lectura de stock: 99.9%
- Exactitud de eventos de movimiento: 99.99%

---

## 7. Diagramas de secuencia

> Todos los diagramas usan Mermaid `sequenceDiagram`. `BUS` = Encore Pub/Sub. `DB` = base del servicio emisor. Los flujos que mutan estado siguen siempre el patrón **outbox transaccional** (ver §7.22).

### 7.1 Login con MFA

```mermaid
sequenceDiagram
    actor U as Usuario
    participant GW as API Gateway
    participant AUTH as authentication
    participant CACHE as Cache
    participant DB as auth DB
    participant BUS as Event Bus

    U->>GW: POST /login {email, password}
    GW->>AUTH: RPC Login()
    AUTH->>DB: SELECT users WHERE email=?
    alt usuario bloqueado o no existe
        AUTH-->>GW: 401 UNAUTHENTICATED
        AUTH->>DB: INSERT login_attempts(success=false)
    else credenciales válidas
        AUTH->>AUTH: verify(password_hash)
        alt two_factor_enabled = true
            AUTH-->>GW: 200 {mfa_challenge_id}
            U->>GW: POST /mfa/verify {code}
            GW->>AUTH: RPC VerifyMFA()
            AUTH->>AUTH: verify TOTP
        end
        AUTH->>DB: INSERT sessions (BEGIN TX)
        AUTH->>DB: INSERT outbox_messages(session.created) 
        AUTH->>DB: COMMIT
        AUTH->>CACHE: SET session:{id} TTL=15m
        AUTH-->>GW: 200 {access_token, refresh_token}
        Note over AUTH,BUS: Relay asíncrono publica el evento (§7.22)
        AUTH->>DB: INSERT security_events(event_type=login_success)
    end
    GW-->>U: respuesta
```

### 7.2 Registro y onboarding de organización

```mermaid
sequenceDiagram
    actor Admin as Admin de clínica
    participant GW as API Gateway
    participant ORG as organizations
    participant AUTH as authentication
    participant SUB as subscriptions
    participant BUS as Event Bus

    Admin->>GW: POST /organizations {name, slug, plan}
    GW->>ORG: RPC CreateOrganization()
    ORG->>ORG: DB TX: INSERT organizations(status=onboarding) + outbox
    ORG-->>BUS: organizations.org.created.v1
    BUS-->>AUTH: consume -> crear auth_user admin inicial
    AUTH->>AUTH: INSERT users + members(role=owner)
    BUS-->>SUB: consume -> crear subscriptions(status=trialing)
    SUB->>SUB: INSERT subscriptions
    ORG-->>GW: 201 {organization_id, status: onboarding}
    Admin->>GW: POST /organizations/{id}/locations
    GW->>ORG: RPC CreateLocation()
    ORG->>ORG: INSERT locations
    ORG->>ORG: UPDATE organizations SET status='active'
    ORG-->>BUS: organizations.location.created.v1
    GW-->>Admin: 200 organización activa
```

### 7.3 Creación de paciente con consentimiento

```mermaid
sequenceDiagram
    actor R as Recepción
    participant GW as API Gateway
    participant CUST as customers
    participant COMP as compliance
    participant BUS as Event Bus

    R->>GW: POST /patients {email, name, phone}
    GW->>CUST: RPC CreateCustomer()
    CUST->>CUST: SELECT customers WHERE email=? (dedup check)
    alt ya existe
        CUST-->>GW: 409 CONFLICT {existing_customer_id}
    else nuevo
        CUST->>CUST: DB TX: INSERT customers + outbox(customer.created)
        CUST-->>BUS: customers.customer.created.v1
        R->>GW: POST /patients/{id}/consents {purpose: data_processing}
        GW->>COMP: RPC GrantConsent()
        COMP->>COMP: SELECT consent_templates WHERE purpose & status=active
        COMP->>COMP: INSERT consents(evidence_uri) + outbox
        COMP-->>BUS: compliance.consent.granted.v1
        CUST-->>GW: 201 {customer_id, consent_id}
    end
```

### 7.4 Búsqueda y reserva de cita (anti doble-reserva)

```mermaid
sequenceDiagram
    actor P as Paciente/Recepción
    participant GW as API Gateway
    participant SCHED as scheduling
    participant DB as scheduling DB
    participant BUS as Event Bus
    participant NOTIF as notifications

    P->>GW: GET /slots?location&date&staff
    GW->>SCHED: RPC SearchSlots()
    SCHED->>DB: SELECT availabilities WHERE is_available=true (cache-aside)
    SCHED-->>GW: 200 [slots]
    P->>GW: POST /appointments {service_id, staff_id, start_time, customer_id, Idempotency-Key}
    GW->>SCHED: RPC BookAppointment()
    SCHED->>DB: BEGIN TX
    SCHED->>DB: SELECT appointments FOR UPDATE WHERE overlap (optimistic: WHERE version=?)
    alt conflicto de horario (version mismatch)
        SCHED->>DB: ROLLBACK
        SCHED-->>GW: 409 CONFLICT slot_unavailable
    else disponible
        SCHED->>DB: INSERT appointments(idempotency_key) ON CONFLICT DO NOTHING
        SCHED->>DB: INSERT appointment_history(action=created)
        SCHED->>DB: INSERT outbox_messages(appointment.booked)
        SCHED->>DB: COMMIT
        SCHED-->>BUS: scheduling.appointment.booked.v1
        BUS-->>NOTIF: consume -> encolar confirmación
        NOTIF->>NOTIF: INSERT notification_schedules
        SCHED-->>GW: 201 {appointment_id}
    end
```

### 7.5 Recordatorio de cita (cron)

```mermaid
sequenceDiagram
    participant CRON as Cron: send_upcoming_reminders (5min)
    participant SCHED as scheduling
    participant NOTIF as notifications
    participant WA as WhatsApp/SMS Provider

    CRON->>SCHED: query appointments WHERE starts_at BETWEEN now()+24h AND now()+24h+5m
    loop por cada cita
        SCHED-->>NOTIF: evento scheduling.appointment.reminder_due.v1 (o RPC directo)
        NOTIF->>NOTIF: SELECT message_opt_outs (customers RPC)
        alt opt_out o rate_limited
            NOTIF->>NOTIF: INSERT notification_schedules(status=suppressed)
        else permitido
            NOTIF->>NOTIF: INSERT notification_schedules(status=pending, idempotency_key)
            NOTIF->>WA: send(template=appointment_reminder)
            alt éxito
                WA-->>NOTIF: 200 delivered
                NOTIF->>NOTIF: UPDATE status='delivered'
            else fallo
                WA-->>NOTIF: error
                NOTIF->>NOTIF: UPDATE status='failed', attempts+1
                Note over NOTIF: reintento vía cron retry_failed_notifications
            end
        end
    end
```

### 7.6 Check-in y encuentro clínico

```mermaid
sequenceDiagram
    actor R as Recepción
    actor D as Odontólogo
    participant GW as API Gateway
    participant SCHED as scheduling
    participant CLIN as clinical
    participant COMP as compliance
    participant BUS as Event Bus

    R->>GW: POST /appointments/{id}/check-in
    GW->>SCHED: RPC CheckIn()
    SCHED->>SCHED: UPDATE appointments SET status='confirmed', checked_in_at=now() + outbox
    SCHED-->>BUS: scheduling.appointment.checked_in.v1
    BUS-->>CLIN: consume -> preparar encounter draft (opcional)
    D->>GW: POST /encounters {appointment_id, patient_id}
    GW->>CLIN: RPC OpenEncounter()
    CLIN->>CLIN: INSERT encounters(status=open) + clinical_access_log(view)
    CLIN-->>COMP: async: INSERT audit_entries(action=clinical.record.viewed)
    D->>GW: POST /encounters/{id}/notes {content}
    GW->>CLIN: RPC AddClinicalNote()
    CLIN->>CLIN: INSERT clinical_notes(version=n, supersedes=prev)
    D->>GW: POST /encounters/{id}/complete
    GW->>CLIN: RPC CompleteEncounter()
    CLIN->>CLIN: UPDATE encounters SET status='completed', closed_at=now()
    CLIN->>CLIN: sign note (is_signed=true) + outbox
    CLIN-->>BUS: clinical.encounter.completed.v1
    BUS-->>SCHED: consume -> UPDATE appointments SET status='completed'
```

### 7.7 Odontograma y plan de tratamiento con consentimiento

```mermaid
sequenceDiagram
    actor D as Odontólogo
    participant GW as API Gateway
    participant CLIN as clinical
    participant COMP as compliance
    participant BUS as Event Bus

    D->>GW: POST /encounters/{id}/odontogram {tooth, finding}
    GW->>CLIN: RPC RecordOdontogramEntry()
    CLIN->>CLIN: INSERT odontogram_entries
    D->>GW: POST /patients/{id}/treatment-plans {procedures[]}
    GW->>CLIN: RPC CreateTreatmentPlan()
    CLIN->>CLIN: INSERT treatment_plans(status=proposed) + treatment_procedures
    CLIN-->>BUS: clinical.treatment_plan.proposed.v1
    D->>GW: solicita consentimiento clínico al paciente
    GW->>COMP: RPC GrantConsent(purpose=clinical)
    COMP->>COMP: INSERT consents(evidence_uri=firma digital)
    COMP-->>BUS: compliance.consent.granted.v1
    BUS-->>CLIN: consume -> UPDATE treatment_plans SET status='consented', consent_id=?
    Note over CLIN: Solo con status='consented' se permite iniciar procedimientos (in_progress)
    CLIN-->>BUS: clinical.treatment_plan.consented.v1
```

### 7.8 Orden y estudio de imagenología

```mermaid
sequenceDiagram
    actor D as Odontólogo
    participant GW as API Gateway
    participant IMG as imaging
    participant STORE as Object Storage
    participant BUS as Event Bus

    D->>GW: POST /imaging/orders {patient_id, study_type, justification}
    GW->>IMG: RPC CreateOrder()
    IMG->>IMG: INSERT imaging_orders(status=ordered) [justification NOT NULL]
    IMG-->>BUS: imaging.order.created.v1
    D->>GW: (en sala) captura estudio
    GW->>IMG: RPC UploadStudy(order_id, file)
    IMG->>STORE: PUT object (cifrado, KMS)
    STORE-->>IMG: storage_uri, checksum
    IMG->>IMG: INSERT imaging_studies(storage_uri, checksum) status=captured
    IMG-->>BUS: imaging.study.captured.v1 (metadata only, sin binario)
    D->>GW: POST /imaging/studies/{id}/report {findings}
    GW->>IMG: RPC SignReport()
    IMG->>IMG: INSERT imaging_reports(signed_at=now())
    IMG-->>BUS: imaging.report.signed.v1
```

### 7.9 Emisión de factura electrónica (con contingencia DIAN)

```mermaid
sequenceDiagram
    actor B as Facturación
    participant GW as API Gateway
    participant FISC as fiscal
    participant INT as integrations
    participant DIAN as DIAN
    participant BUS as Event Bus

    B->>GW: POST /invoices {patient_id, lines[], Idempotency-Key}
    GW->>FISC: RPC CreateInvoice()
    FISC->>FISC: INSERT invoices(status=draft) + invoice_lines
    FISC->>FISC: validar reglas fiscales (secuencia, totales)
    FISC->>FISC: UPDATE status='validating'
    FISC-->>BUS: fiscal.invoice.validating.v1
    BUS-->>INT: consume -> enviar a DIAN
    INT->>DIAN: transmitir XML firmado
    alt DIAN disponible y acepta
        DIAN-->>INT: 200 {cufe}
        INT-->>FISC: RPC MarkIssued(cufe)
        FISC->>FISC: UPDATE invoices SET status='issued', full_number=prefix+seq
        FISC-->>BUS: fiscal.invoice.issued.v1
    else DIAN no disponible
        INT-->>FISC: timeout/error
        FISC->>FISC: UPDATE invoices SET status='contingency'
        FISC->>FISC: INSERT dian_transmission_queue(next_attempt_at=now()+backoff)
        FISC-->>BUS: fiscal.invoice.contingency.v1
        Note over FISC: Cron retry_failed_dian_transmissions reintenta cada 15min
        Note over FISC: La factura NUNCA se pierde; permanece consultable en estado contingency
    else DIAN rechaza (validación)
        DIAN-->>INT: 422 {errors}
        INT-->>FISC: RPC MarkRejected(errors)
        FISC->>FISC: UPDATE invoices SET status='rejected'
        FISC-->>BUS: fiscal.invoice.rejected.v1
    end
    FISC-->>GW: 201/202 {invoice_id, status}
```

### 7.10 Pago con PSP y conciliación diaria

```mermaid
sequenceDiagram
    actor P as Paciente
    participant GW as API Gateway
    participant PAY as payments
    participant PSP as PSP externo
    participant FISC as fiscal
    participant CRON as Cron: reconcile_daily_payments

    P->>GW: POST /payments/intents {invoice_id, amount, Idempotency-Key}
    GW->>PAY: RPC CreatePaymentIntent()
    PAY->>PAY: INSERT payment_intents(status=created)
    PAY->>PSP: create_intent(token, amount)
    PSP-->>PAY: {psp_intent_ref, client_secret}
    PAY-->>GW: 201 {client_secret}
    P->>PSP: confirma pago (widget PSP, tokenizado — nunca toca nuestro backend con el PAN)
    PSP-->>GW: webhook POST /webhooks/psp {event, signature}
    GW->>PAY: RPC HandlePSPWebhook()
    PAY->>PAY: verificar firma (HMAC)
    alt firma inválida
        PAY-->>GW: 400 reject
    else válida
        PAY->>PAY: INSERT stripe_events (idempotente por provider_event_id)
        PAY->>PAY: INSERT payments(status=captured) + outbox
        PAY-->>BUS: payments.payment.captured.v1
        BUS-->>FISC: consume -> vincular pago a invoice, marcar conciliado parcialmente
    end
    CRON->>PAY: ejecuta diariamente
    PAY->>PSP: fetch settlement report
    PAY->>PAY: comparar vs payments locales
    PAY->>PAY: INSERT reconciliation_runs(matched/unmatched)
    alt unmatched > 0
        PAY-->>BUS: alerta ops (SEV2)
    end
```

### 7.11 Movimiento de inventario con trazabilidad de lote

```mermaid
sequenceDiagram
    actor D as Odontólogo
    participant GW as API Gateway
    participant CLIN as clinical
    participant INV as inventory
    participant BUS as Event Bus

    D->>GW: POST /encounters/{id}/procedures/{pid}/consume-material {item_id, lot_id, qty}
    GW->>CLIN: RPC LinkMaterialConsumption()
    CLIN->>INV: RPC ConsumeStock(item_id, lot_id, qty, reference=treatment_procedure)
    INV->>INV: SELECT lots WHERE id=lot_id
    alt lot.status IN ('expired','recalled')
        INV-->>CLIN: 409 CONFLICT lot_blocked
        CLIN-->>GW: 409 material no disponible
    else lot válido
        INV->>INV: BEGIN TX
        INV->>INV: UPDATE stock_levels SET quantity_on_hand = quantity_on_hand - qty
        Note over INV: CHECK quantity_on_hand >= 0 previene stock negativo
        INV->>INV: INSERT stock_movements(type=consumption, idempotency_key)
        INV->>INV: INSERT outbox(stock.consumed)
        INV->>INV: COMMIT
        INV-->>BUS: inventory.stock.consumed.v1
        INV->>CLIN: RPC result {movement_id}
        CLIN->>CLIN: UPDATE treatment_procedures SET lot_reference_id=movement_id
        CLIN-->>GW: 200 OK
    end
```

### 7.12 Detección de no-show (cron)

```mermaid
sequenceDiagram
    participant CRON as Cron: detect_no_show (30min)
    participant SCHED as scheduling
    participant NOTIF as notifications
    participant BUS as Event Bus

    CRON->>SCHED: SELECT appointments WHERE status='confirmed' AND start_time < now()-30min
    loop por cada cita vencida sin check-in
        SCHED->>SCHED: BEGIN TX
        SCHED->>SCHED: UPDATE appointments SET status='no_show'
        SCHED->>SCHED: INSERT appointment_history(action=no_show)
        SCHED->>SCHED: INSERT outbox(appointment.no_show)
        SCHED->>SCHED: COMMIT
        SCHED-->>BUS: scheduling.appointment.no_show.v1
        BUS-->>NOTIF: consume -> notificar recepción / marketing de reactivación
    end
```

### 7.13 Mensaje entrante → IA → escalamiento humano

```mermaid
sequenceDiagram
    actor P as Paciente
    participant WA as WhatsApp/SMS
    participant MSG as messaging
    participant AGENTS as agents (ADK Go)
    participant LLM as LLM Provider
    participant H as Staff humano

    P->>WA: envía mensaje
    WA-->>MSG: webhook inbound
    MSG->>MSG: INSERT conversations (si no existe) + messages(direction=inbound)
    Note over MSG: body_raw tratado como INPUT NO CONFIABLE
    MSG->>AGENTS: RPC HandleInboundMessage(conversation_id, text)
    AGENTS->>AGENTS: INSERT agent_sessions(agent_type=booking)
    AGENTS->>AGENTS: aplicar guardrails de entrada (prompt injection scan)
    alt guardrail bloquea
        AGENTS->>AGENTS: INSERT guardrail_triggers(action=blocked)
        AGENTS-->>MSG: RPC Escalate(reason=guardrail_triggered)
    else pasa guardrails
        AGENTS->>LLM: complete(prompt, tools=[search_slots, faq])
        LLM-->>AGENTS: respuesta / tool_call
        AGENTS->>AGENTS: INSERT agent_tool_calls
        alt urgencia detectada (dolor severo, trauma, sangrado)
            AGENTS->>AGENTS: INSERT guardrail_triggers(type=urgency, action=escalated)
            AGENTS-->>MSG: RPC Escalate(reason=urgency)
            MSG->>MSG: UPDATE conversations SET status='pending_human', escalated_to_human=true
            MSG-->>BUS: messaging.urgency.detected.v1
            BUS-->>H: notificación inmediata (push/SMS interno)
        else respuesta normal
            AGENTS-->>MSG: respuesta generada
            MSG->>MSG: INSERT messages(direction=outbound, sender_type=ai_agent)
            MSG->>WA: enviar respuesta
        end
    end
```

### 7.14 Agente IA: sesión, propuesta, aprobación humana y ejecución

```mermaid
sequenceDiagram
    actor D as Odontólogo/Staff
    participant GW as API Gateway
    participant AGENTS as agents
    participant LLM as LLM Provider
    participant SCHED as scheduling
    participant BUS as Event Bus

    D->>GW: "agenda una cita de control para el paciente X la próxima semana"
    GW->>AGENTS: RPC StartSession(agent_type=booking)
    AGENTS->>AGENTS: check kill_switches (global, agent:booking, org:{id})
    alt kill switch activo
        AGENTS-->>GW: 503 agent_disabled (fallback: flujo manual)
    else habilitado
        AGENTS->>AGENTS: INSERT agent_sessions(status=active)
        AGENTS->>LLM: complete(prompt v_current, tools=[search_slots, create_proposal])
        LLM-->>AGENTS: tool_call: search_slots(...)
        AGENTS->>SCHED: RPC SearchSlots() [tool autorizada, read-only]
        SCHED-->>AGENTS: [slots]
        AGENTS->>LLM: continue(tool_result)
        LLM-->>AGENTS: tool_call: create_proposal(slot_id, patient_id)
        AGENTS->>AGENTS: INSERT agent_proposals(status=pending, risk_level=medium, expires_at=+15min)
        AGENTS-->>BUS: agents.proposal.created.v1
        AGENTS-->>GW: 200 {proposal_id, summary}
        GW-->>D: "Propongo: Cita martes 10am con Dr. X — ¿Confirmas?"
        D->>GW: POST /proposals/{id}/approve
        GW->>AGENTS: RPC ApproveProposal()
        AGENTS->>AGENTS: UPDATE agent_proposals SET status='approved', reviewed_by, reviewed_at
        AGENTS-->>BUS: agents.proposal.approved.v1
        AGENTS->>SCHED: RPC BookAppointment(...) [ejecución vía tool autorizada]
        SCHED-->>AGENTS: {appointment_id}
        AGENTS->>AGENTS: UPDATE agent_proposals SET status='executed', execution_result
        AGENTS->>AGENTS: UPDATE agent_sessions SET status='completed', token_usage, cost_cents
    end
```

### 7.15 Kill switch de agente (activación de emergencia)

```mermaid
sequenceDiagram
    actor Sec as Security/On-call
    participant GW as API Gateway
    participant AGENTS as agents
    participant BUS as Event Bus
    participant ALL as Todos los agentes activos

    Sec->>GW: POST /agents/kill-switch {scope: "agent:billing", reason}
    GW->>AGENTS: RPC ActivateKillSwitch()
    AGENTS->>AGENTS: UPDATE kill_switches SET is_active=true, activated_by, activated_at
    AGENTS-->>BUS: agents.kill_switch.activated.v1 (alta prioridad)
    BUS-->>ALL: consume -> cachear estado kill_switch localmente (TTL corto)
    Note over ALL: Cada StartSession/ToolCall valida kill_switches antes de proceder
    AGENTS->>AGENTS: UPDATE agent_sessions SET status='killed' WHERE agent_type='billing' AND status='active'
    AGENTS-->>GW: 200 {scope, active: true}
    Note over Sec: Alerta SEV2 automática + entrada en runbook "LLM outage / agent incident"
```

### 7.16 Derecho ARCO

```mermaid
sequenceDiagram
    actor P as Paciente/Titular
    participant GW as API Gateway
    participant COMP as compliance
    participant CUST as customers
    participant CLIN as clinical
    actor DPO as Oficial de Privacidad

    P->>GW: POST /arco-requests {type: access, document}
    GW->>COMP: RPC CreateARCORequest()
    COMP->>COMP: INSERT arco_requests(status=received, due_at=+2 días hábiles)
    COMP-->>BUS: compliance.arco.received.v1
    DPO->>GW: valida identidad
    GW->>COMP: RPC VerifyIdentity()
    COMP->>COMP: UPDATE status='identity_verified'
    DPO->>GW: procesa solicitud
    COMP->>CUST: RPC GetCustomerData()
    COMP->>CLIN: RPC GetClinicalSummary() [con auditoría de acceso]
    COMP->>COMP: UPDATE status='in_progress'
    DPO->>GW: POST /arco-requests/{id}/resolve {resolution_notes}
    GW->>COMP: RPC ResolveRequest()
    COMP->>COMP: UPDATE status='resolved', resolved_at, evidence_uri
    COMP-->>BUS: compliance.arco.resolved.v1
    COMP-->>P: notificación de resolución
```

### 7.17 Webhook entrante de integración (firma, DLQ, reintento)

```mermaid
sequenceDiagram
    participant EXT as Proveedor externo
    participant GW as API Gateway
    participant INT as integrations
    participant DLQ as dead_letter_messages
    participant TARGET as Servicio destino (ej. payments)

    EXT->>GW: POST /webhooks/{provider} {payload, signature header}
    GW->>INT: RPC ReceiveWebhook()
    INT->>INT: verificar firma HMAC/JWT del proveedor
    alt firma inválida
        INT->>INT: INSERT integration_sync_logs(sync_type=import, error_count=1)
        INT-->>GW: 400 (no reintenta el proveedor con backoff nuestro, responde rápido)
    else firma válida
        INT->>INT: INSERT integration_sync_logs(sync_type=import, success_count=1) [idempotente por provider_event_id]
        INT-->>GW: 200 ACK inmediato (< 300ms, procesamiento asíncrono después)
        INT->>INT: procesar payload -> mapear a evento normalizado
        INT->>TARGET: RPC/evento normalizado
        alt éxito
            INT->>INT: UPDATE integrations SET sync_status='synced'
        else fallo transitorio
            INT->>INT: UPDATE attempts+1, sync_status sigue 'syncing'
            Note over INT: reintento con backoff exponencial + jitter, máx 5 intentos
            alt agotados los reintentos
                INT->>DLQ: INSERT dead_letter_messages
                INT->>INT: UPDATE sync_status='error'
                Note over INT: Alerta SEV1 si el payload es clínico/fiscal, SEV2 en otro caso
            end
        end
    end
```

### 7.18 Break-glass access a historia clínica

```mermaid
sequenceDiagram
    actor S as Staff (sin permiso estándar)
    participant GW as API Gateway
    participant CLIN as clinical
    participant COMP as compliance
    actor Sec as Security/Compliance (revisión posterior)

    S->>GW: GET /patients/{id}/clinical-record?break_glass_reason=emergencia
    GW->>CLIN: RPC GetClinicalRecord(break_glass=true)
    CLIN->>CLIN: validar rol -> no autorizado por RBAC estándar
    alt break_glass_reason vacío
        CLIN-->>GW: 403 FORBIDDEN
    else con justificación
        CLIN->>CLIN: permitir acceso EXCEPCIONAL
        CLIN->>CLIN: INSERT clinical_access_log(access_kind=break_glass, reason)
        CLIN-->>COMP: async INSERT audit_entries(action=clinical.record.break_glass)
        CLIN-->>GW: 200 {record} (con banner de acceso excepcional registrado)
        COMP-->>BUS: compliance.break_glass.triggered.v1 (alta prioridad)
        BUS-->>Sec: notificación inmediata para revisión en <24h
    end
```

### 7.19 Renovación de suscripción y dunning

```mermaid
sequenceDiagram
    participant CRON as Cron: subscription_renewal (diario)
    participant SUB as subscriptions
    participant PAY as payments
    participant BUS as Event Bus

    CRON->>SUB: SELECT subscriptions WHERE period_end <= now()+1d AND status='active'
    loop por cada suscripción
        SUB->>PAY: RPC ChargeSubscription(org_id, plan.price, idempotency_key)
        alt cobro exitoso
            PAY-->>SUB: {payment_id, status: captured}
            SUB->>SUB: UPDATE subscriptions SET period_start/end += period
            SUB-->>BUS: subscriptions.subscription.renewed.v1
        else cobro fallido
            PAY-->>SUB: {status: failed}
            SUB->>SUB: INSERT dunning_attempts(status=failed, attempt_number+1)
            alt intentos < max_dunning_attempts
                SUB->>SUB: UPDATE status='past_due'
                SUB-->>BUS: subscriptions.subscription.past_due.v1
                Note over SUB: Cron reintenta en +2 días
            else intentos agotados
                SUB->>SUB: UPDATE status='suspended'
                SUB-->>BUS: subscriptions.subscription.suspended.v1
                Note over SUB: Todos los servicios validan entitlements activos antes de operar
            end
        end
    end
```

### 7.20 Agregación de uso y aplicación de cuotas

```mermaid
sequenceDiagram
    participant AGENTS as agents (u otro servicio emisor)
    participant USAGE as usage
    participant CRON as Cron: aggregate_daily_usage
    participant SUB as subscriptions

    AGENTS->>USAGE: evento agents.session.completed.v1 {tokens, cost_cents}
    USAGE->>USAGE: INSERT analytics_events(metric=ai_tokens, idempotency_key) [consumer idempotente]
    USAGE->>USAGE: SELECT usage_metrics WHERE org_id & metric
    alt uso acumulado > límite
        USAGE-->>BUS: usage.quota.exceeded.v1
        BUS-->>AGENTS: consume -> aplicar rate limit / degradar a modelo más económico
    end
    CRON->>USAGE: ejecuta diariamente (00:15)
    USAGE->>USAGE: agregar analytics_events del día -> UPSERT daily_metrics
    USAGE-->>SUB: RPC/evento para billing basado en consumo (si el plan es usage-based)
```

### 7.21 Incidente de seguridad / sospecha de fuga de datos

```mermaid
sequenceDiagram
    participant MON as Sistema de monitoreo (DLP/alertas)
    participant COMP as compliance
    actor Sec as Security on-call
    participant AGENTS as agents

    MON->>MON: detecta patrón anómalo (ej. exportación masiva de PHI, guardrail_triggered en burst)
    MON-->>Sec: PAGE SEV1
    Sec->>COMP: consulta audit_entries + clinical_access_log filtrado por actor/rango de tiempo
    COMP-->>Sec: {resultados}
    alt confirma incidente
        Sec->>AGENTS: POST /agents/kill-switch {scope: global} (si origen es un agente)
        Sec->>COMP: INSERT legal_holds sobre recursos afectados
        Sec->>COMP: abre postmortem (runbook "Sospecha de breach")
        Note over Sec: Notificación a DPO/Legal según plazos normativos si se confirma fuga
    else falso positivo
        Sec->>MON: ajustar regla de detección
    end
```

### 7.22 Outbox pattern — publicación confiable de eventos (flujo transversal)

```mermaid
sequenceDiagram
    participant SVC as Cualquier servicio (ej. scheduling)
    participant DB as DB del servicio
    participant RELAY as Outbox Relay (cron/worker)
    participant BUS as Event Bus (Encore Pub/Sub)
    participant CONS as Servicio consumidor

    SVC->>DB: BEGIN TX
    SVC->>DB: INSERT/UPDATE tabla de negocio
    SVC->>DB: INSERT outbox_messages(status=pending, payload=envelope)
    SVC->>DB: COMMIT
    Note over SVC,DB: Escritura de negocio y outbox son ATÓMICAS (misma transacción)
    RELAY->>DB: SELECT outbox_messages WHERE status='pending' ORDER BY created_at LIMIT N
    RELAY->>BUS: publish(event)
    alt publicación exitosa
        BUS-->>RELAY: ack
        RELAY->>DB: UPDATE outbox_messages SET status='published'
    else fallo de publicación
        RELAY->>DB: UPDATE outbox_messages SET status='failed', attempts+1
        Note over RELAY: reintento con backoff; alerta si backlog > umbral
    end
    BUS-->>CONS: deliver(event) [at-least-once]
    CONS->>CONS: SELECT processed_events WHERE event_id=?
    alt ya procesado
        CONS->>CONS: no-op (idempotencia)
    else nuevo
        CONS->>CONS: ejecutar efectos de negocio
        CONS->>CONS: INSERT processed_events(event_id, consumer)
    end
```

### 7.23 Ciclo de esterilización (bioseguridad)

```mermaid
sequenceDiagram
    actor T as Técnico
    participant GW as API Gateway
    participant CLIN as clinical
    participant BUS as Event Bus

    T->>GW: POST /sterilization-cycles {autoclave_id, cycle_number}
    GW->>CLIN: RPC StartSterilizationCycle()
    CLIN->>CLIN: INSERT sterilization_cycles(status=in_progress, started_at=now())
    T->>GW: POST /sterilization-cycles/{id}/complete {temperature, pressure, duration, biological_passed, chemical_passed}
    GW->>CLIN: RPC CompleteSterilizationCycle()
    alt indicadores pasaron
        CLIN->>CLIN: UPDATE status='completed', completed_at=now()
        CLIN-->>BUS: clinical.sterilization_cycle.completed.v1
    else indicadores fallaron
        CLIN->>CLIN: UPDATE status='failed'
        CLIN-->>BUS: clinical.sterilization_cycle.failed.v1
        Note over CLIN: Alerta a bioseguridad, lote de instrumental bloqueado
    end
```

### 7.24 Hash chain verification (tamper detection)

```mermaid
sequenceDiagram
    participant CRON as Cron: verify_audit_chain (diario)
    participant COMP as compliance
    participant DB as compliance DB
    participant ALERT as Alerting

    CRON->>COMP: RPC VerifyAuditChain()
    COMP->>DB: SELECT audit_entries ORDER BY occurred_at ASC LIMIT 1000 OFFSET N
    loop por cada entry
        COMP->>COMP: expected_hash = SHA256(id || occurred_at || action || previous_hash)
        alt expected_hash != entry_hash
            COMP->>ALERT: PAGE SEV1 "Audit chain tampered"
            COMP->>COMP: INSERT security_events(event_type=audit_tamper_detected)
            Note over COMP: Detener verificación, escalar a security on-call
        else hash válido
            COMP->>COMP: continue
        end
    end
    COMP->>DB: UPDATE audit_chain_checkpoints SET last_verified_at=now()
```

### 7.25 LLM Provider Failover

```mermaid
sequenceDiagram
    participant AGENTS as agents
    participant PRIMARY as Primary LLM (Gemini)
    participant FALLBACK as Fallback LLM (OpenAI)
    participant METRICS as Metrics

    AGENTS->>PRIMARY: complete(prompt, tools)
    alt timeout o error
        PRIMARY-->>AGENTS: error/timeout
        AGENTS->>METRICS: increment llm_failover_count
        AGENTS->>FALLBACK: complete(prompt, tools)
        alt fallback success
            FALLBACK-->>AGENTS: response
            AGENTS->>AGENTS: continuar flujo
        else fallback también falla
            FALLBACK-->>AGENTS: error
            AGENTS->>AGENTS: activar kill_switch temporal
            AGENTS-->>AGENTS: fallback a respuesta templated o escalamiento humano
        end
    else success
        PRIMARY-->>AGENTS: response
        AGENTS->>AGENTS: continuar flujo
    end
```

---

## 8. SLOs, SLIs y error budgets

### 8.1 SLOs globales por journey

| Journey | SLI | SLO | Ventana |
|---|---|---:|---:|
| Autenticación | Login exitoso | 99.95% | 30 días |
| Agenda | Reserva exitosa | 99.9% | 30 días |
| Historia clínica | Lectura/escritura autorizada | 99.95% | 30 días |
| Facturación | Validación fiscal | 99.9% | 30 días |
| Eventos críticos | Publicación correcta (outbox) | 99.95% | 30 días |
| Consumidores críticos | Procesamiento sin DLQ | 99.9% | 30 días |
| IA conversacional | Respuesta útil sin fallo | 99% | 30 días |

### 8.2 Latencia objetivo

| Operación | p50 | p95 | p99 |
|---|---:|---:|---:|
| Lecturas simples | < 150 ms | < 300 ms | < 600 ms |
| Escrituras simples | < 250 ms | < 600 ms | < 1000 ms |
| Búsqueda de slots | < 300 ms | < 700 ms | < 1200 ms |
| Webhook processing ack | < 300 ms | < 1 s | < 2 s |
| Evento publish (outbox relay) | < 100 ms | < 500 ms | < 1000 ms |
| Consumer lag crítico | < 1 s | < 5 s | < 15 s |
| IA respuesta simple | < 1.5 s | < 3 s | < 6 s |

### 8.3 Error budget

```text
error_budget = 100% - SLO
```

Ejemplo 99.9% mensual → `budget = 0.1%` ≈ 43.2 minutos de indisponibilidad por mes.

**Política:**
- Budget consumido > 50% → se congelan features no críticos
- Budget consumido > 80% → se exige plan de confiabilidad antes de nuevas features
- Incidentes SEV1 requieren postmortem y acciones de prevención en <5 días hábiles

---

## 9. Confiabilidad y resiliencia

### 9.1 Patrones obligatorios

1. **Timeouts en toda llamada externa/entre servicios:**
   - Lecturas: 1-2 s · Escrituras: 2-5 s · LLM: 10-30 s · Proveedores fiscales/PSP: 10-30 s
2. **Retries** solo en operaciones idempotentes, backoff exponencial + jitter, máx. 5 intentos
3. **Circuit breaker** (`closed → open → half-open`) para LLM, DIAN, PSP, mensajería, laboratorios
4. **Bulkheads:** colas separadas para procesos críticos vs. no críticos; límites de concurrencia por integración
5. **Backpressure:** rechazo controlado (429) o encolamiento cuando hay saturación
6. **Graceful degradation:** el sistema debe permitir operación 100% manual si falla la IA

### 9.2 Matriz de degradación

| Componente caído | Comportamiento esperado |
|---|---|
| LLM | Agentes desactivados (kill switch automático); flujos manuales activos |
| Cache | Operación más lenta pero funcional (fallback a DB) |
| Event Bus | Escrituras críticas con outbox retenido y alerta de backlog |
| DIAN | Facturas en `validating`/`contingency`, cola de reintento |
| PSP | Pagos pendientes de conciliación, reintento de webhook |
| WhatsApp/SMS | Notificaciones en cola, fallback a email si aplica |
| Imaging storage | Órdenes activas, captura diferida |
| Reporting/dashboards | Degradados, operación core intacta |

### 9.3 RPO / RTO

| Componente | RPO objetivo | RTO objetivo |
|---|---:|---:|
| PostgreSQL principal | ≤ 5 min | ≤ 1 h |
| Object storage | ≤ 15 min | ≤ 4 h |
| Eventos/outbox | ≤ 5 min | ≤ 1 h |
| Dashboards/reportes | ≤ 24 h | ≤ 24 h |

### 9.4 Backups

Backup diario completo · PITR para PostgreSQL · prueba de restauración mensual · backups cifrados.

Retención mínima:
- Operativa: 30 días
- Auditoría/legal: según norma (≥5 años)
- Facturación: según norma fiscal

---

## 10. Arquitectura de eventos en producción

### 10.1 Tabla `outbox_messages` (por servicio)

```sql
CREATE TABLE outbox_messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type    TEXT NOT NULL,
  aggregate_id      UUID NOT NULL,
  event_type        TEXT NOT NULL,
  payload           JSONB NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','failed')),
  attempts          INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at      TIMESTAMPTZ
);
CREATE INDEX idx_outbox_pending ON outbox_messages (status, created_at) WHERE status = 'pending';
```

### 10.2 Tabla `processed_events` (por servicio consumidor)

```sql
CREATE TABLE processed_events (
  event_id          UUID NOT NULL,
  consumer          TEXT NOT NULL,
  processed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, consumer)
);
```

**Regla:** si `event_id` ya existe para ese `consumer`, no se ejecutan efectos secundarios.

### 10.3 Dead Letter Queue

Cada topic crítico tiene DLQ. Alertas: DLQ > 10 mensajes en 15 min → SEV2. DLQ con mensajes clínicos/fiscales → SEV1 si hay riesgo de pérdida.

### 10.4 Calidad de eventos

- Schema validation en CI
- Contract tests entre productor/consumidor
- El productor no puede eliminar/renombrar campos obligatorios sin versión nueva (`v2`)
- Eventos nunca contienen PHI innecesaria (solo IDs + metadata mínima)

---

## 11. API standards y versioning

### 11.1 Diseño

- Endpoints orientados a recursos/comandos
- Versionado por contrato (header `Api-Version: 2026-08-07`)
- Errores estructurados (§5.4)
- `Idempotency-Key` en mutaciones
- Paginación cursor-based en listas grandes

### 11.2 Rate limiting

Límites por:
- IP
- Usuario
- Organización
- Endpoint
- Agente IA
- Webhooks entrantes

Respuesta: `429 Too Many Requests` + header `Retry-After`.

### 11.3 Versioning Strategy (P1 gap)

```text
Header: Api-Version: 2026-08-07
Default: latest stable version
Deprecation: 6 meses de aviso antes de eliminar versión
Sunset: header Sunset: Sat, 01 Jan 2028 00:00:00 GMT
```

---

## 12. Multi-tenancy production-grade

### 12.1 Aislamiento

Toda entidad incluye `organization_id`. Toda query valida `WHERE organization_id = :org_id` (enforced por middleware de tenant context + revisión en code review + tests automáticos).

### 12.2 Controles

- Middleware de tenant context en cada RPC
- Cache keys con `organization_id`
- Logs con `organization_id`
- Eventos con `organization_id`
- Pruebas automáticas cross-tenant (intentar leer datos de otro tenant debe fallar siempre)
- Auditoría de accesos cross-tenant en soporte/break-glass

### 12.3 Noisy neighbor

- Cuotas por organización (`usage_metrics`)
- Límites de concurrencia
- Rate limits
- Presupuestos de IA (`agent_sessions.cost_cents`)
- Colas prioritarias para tenants enterprise

---

## 13. Seguridad production-grade

### 13.1 Zero Trust

- Ningún endpoint público sin autenticación, salvo webhooks firmados
- Servicio a servicio con identidad (mTLS o JWT de service account)
- Autorización por rol y recurso
- Validación de tenant en cada request

### 13.2 Threat model resumido

| Amenaza | Control |
|---|---|
| Suplantación de usuario | MFA, JWT corto, refresh revocable |
| Suplantación de agente | Service account, tool allowlist, `agent_sessions` auditado |
| Tampering de eventos | Schema validation, auditoría, envelope con `event_id` único |
| Repudio | Auditoría append-only (`audit_entries`) |
| Fuga de PHI | RBAC, minimización de datos en eventos, redaction, DLP |
| DoS | Rate limits, cuotas, backpressure, circuit breakers |
| Elevación de privilegios | Least privilege, tests de autorización automatizados |
| Prompt injection | Guardrails, tool allowlist, input no confiable, aprobación humana |

### 13.3 Protección de datos

- TLS en tránsito
- Cifrado en reposo (AES-256)
- Claves gestionadas por KMS
- Secrets en vault (nunca en DB ni en código)
- Rotación de secretos cada 90 días o ante incidente
- Logs sin PHI directa salvo redacción controlada

### 13.4 Auditoría — eventos auditables mínimos

- Login/logout
- Cambio de roles
- Acceso a historia clínica
- Edición clínica
- Aprobación de propuesta IA
- Emisión fiscal
- Ajuste de inventario
- Acceso de soporte break-glass
- Exportación de datos
- Webhooks recibidos

### 13.5 Seguridad en IA

- El agente no recibe secretos
- El agente no accede directamente a DB (solo vía tools RPC)
- El agente solo usa tools de su `allowed_tools`
- Los outputs estructurados se validan contra schema
- Las acciones de riesgo medio/alto/crítico requieren aprobación (`agent_proposals`)
- Se registra input/output resumido, no PHI completa si no es necesaria

---

## 14. Data Residency & Cross-Border Transfers 🆕

### 14.1 Región primaria

**AWS `sa-east-1` (São Paulo)** o **GCP `southamerica-east1` (São Paulo)** como región primaria para todos los datos de tenants colombianos.

**Razón:**
- Cumplimiento Ley 1581/2012 (protección de datos personales en Colombia)
- Latencia reducida para usuarios en Colombia
- Soberanía de datos

### 14.2 Data Processing Agreements (DPA)

Todo proveedor externo que procese PHI debe tener DPA firmado:

| Proveedor | DPA Status | Región de procesamiento |
|---|---|---|
| Google Gemini (ADK) | Pendiente | US (requiere redaction de PHI) |
| OpenAI (fallback) | Pendiente | US (requiere redaction de PHI) |
| Anthropic (fallback) | Pendiente | US (requiere redaction de PHI) |
| Stripe | Firmado | US (PCI compliant) |
| SendGrid | Firmado | US (solo email, no PHI) |
| Twilio | Firmado | US (solo SMS, no PHI) |
| Meta WhatsApp | Firmado | US (solo metadata, no PHI en templates) |

### 14.3 Redaction de PHI antes de enviar a LLM

**Regla crítica:** Nunca enviar PHI completa a LLM externo.

**Campos a redactar:**
- Nombres completos → "Paciente"
- Números de identificación → "[REDACTED]"
- Fechas de nacimiento → edad aproximada ("adulto", "menor")
- Direcciones → "[REDACTED]"
- Teléfonos/emails → "[REDACTED]"

**Campos permitidos (metadata clínica anonimizada):**
- Edad aproximada
- Género
- Diagnósticos (códigos CIE-10, no descripciones)
- Procedimientos (códigos CUPS, no descripciones)
- Medicamentos (nombres genéricos, no dosis específicas)

### 14.4 LLM Provider Abstraction Layer (P1 gap)

```go
type LLMProvider interface {
    Complete(ctx context.Context, prompt string, tools []Tool) (*Response, error)
    Name() string
    Region() string
}

// Implementaciones
type GeminiProvider struct { ... }
type OpenAIProvider struct { ... }
type AnthropicProvider struct { ... }
type LocalLLMProvider struct { ... }  // para tenants enterprise con requisitos de soberanía
```

**Failover strategy:**
1. Primary: Gemini (sa-east-1 si disponible, else us-east-1)
2. Fallback 1: OpenAI (us-east-1)
3. Fallback 2: Anthropic (us-east-1)
4. Fallback 3: Respuesta templated + escalamiento humano

### 14.5 Consentimiento para transferencia internacional

Si el LLM procesa datos en US, el paciente debe otorgar consentimiento explícito:

```text
Consentimiento para procesamiento de datos en el extranjero:
"Autorizo a [Clínica] a utilizar servicios de inteligencia artificial 
ubicados en Estados Unidos para asistir en [propósito específico]. 
Mis datos serán anonimizados antes de ser enviados."
```

### 14.6 Plan de contingencia por cambio de política de proveedor

Si un proveedor LLM cambia términos (ej: empieza a entrenar con datos de clientes):

1. **Detección:** Monitoreo de términos de servicio + alertas legales
2. **Evaluación:** Impacto en privacidad y cumplimiento
3. **Migración:** Activar fallback provider en <24h
4. **Comunicación:** Notificar a DPO y pacientes afectados si aplica
5. **Auditoría:** Registrar incidente en `audit_entries`

---

## 15. Privacidad y cumplimiento Colombia

### 15.1 Clasificación de datos

| Nivel | Ejemplos | Controles |
|---|---|---|
| Público | Nombre comercial | Ninguno especial |
| Interno | IDs, configuraciones | Auth |
| Personal | Teléfono, email | Protección de datos (Ley 1581/2012) |
| Sensible/PHI | Historia clínica | RBAC, auditoría, cifrado |
| Financiero | Facturas, pagos | Auditoría, cifrado |
| Credenciales | Contraseñas, tokens | Máxima seguridad, vault/KMS |

### 15.2 Consentimientos soportados

- Tratamiento de datos
- Clínico informado
- Teleodontología
- Imágenes
- Marketing
- Grabación de llamadas (si aplica)
- Uso de IA (si la organización lo requiere)
- **Transferencia internacional de datos** (si LLM está en US)

### 15.3 Derechos ARCO — flujo (ver diagrama §7.16)

```text
Solicitud -> Validación de identidad -> Clasificación -> Resolución -> Respuesta -> Evidencia
```

SLA interno recomendado:
- Respuesta inicial: 2 días hábiles
- Resolución: según norma vigente (máximo 10 días hábiles)

### 15.4 Retención

- Historia clínica: según norma colombiana vigente (Resolución 1995/1999 y actualizaciones)
- Facturas: según norma fiscal DIAN
- Auditoría: mínimo 5 años
- Logs técnicos: 90-180 días hot, archivo frío según política
- Conversaciones: según política organizacional y consentimiento

### 15.5 Transferencia a LLM externo

- Revisar DPA
- Confirmar que el proveedor no entrena con datos del cliente
- Minimizar PHI enviada (usar resúmenes/IDs, no historia completa)
- Aplicar redaction cuando sea posible
- Registrar consentimiento de uso de IA si aplica
- Evaluar residencia de datos
- Mantener plan de fallback si el proveedor cambia de política

---

## 16. Clinical Validation Process para IA 🆕

### 16.1 Principio

**La IA no diagnostica ni prescribe.** Solo asiste documentación, sugiere códigos, y propone acciones administrativas.

### 16.2 Clinical Advisory Board

**Composición:**
- 2 odontólogos externos (no empleados de Clockee)
- 1 especialista en ética médica
- 1 abogado de derecho sanitario
- 1 representante de pacientes

**Responsabilidades:**
- Revisar y aprobar prompts críticos (cada 6 meses)
- Evaluar casos de "harm" (propuestas rechazadas por riesgo clínico)
- Aprobar nuevas tools para agentes clínicos
- Revisar incidentes de seguridad del paciente relacionados con IA

### 16.3 Métricas de validación clínica

| Métrica | Objetivo | Frecuencia de medición |
|---|---|---|
| Tasa de aceptación de propuestas clínicas | > 80% | Semanal |
| Tasa de rechazo por riesgo clínico | < 5% | Semanal |
| Tiempo promedio de revisión humana | < 30s | Semanal |
| Exactitud de códigos CIE-10/CUPS sugeridos | > 95% | Mensual |
| Falsos positivos en detección de urgencias | < 2% | Mensual |

### 16.4 A/B testing de propuestas

**Flujo:**
1. Generar propuesta con modelo A (control)
2. Generar propuesta con modelo B (variante)
3. Presentar ambas al humano (ciego)
4. Registrar cuál fue aceptada
5. Analizar diferencias en aceptación

**Criterio de éxito:** Modelo B debe tener >5% más aceptación que modelo A para ser promovido.

### 16.5 Post-market surveillance

**Monitoreo continuo de:**
- Propuestas rechazadas por riesgo clínico
- Incidentes de seguridad del paciente relacionados con IA
- Quejas de pacientes sobre consejos de IA
- Errores de codificación detectados en auditoría

**Acción si se detecta patrón de harm:**
1. Activar kill switch para el agente afectado
2. Convocar Clinical Advisory Board en <48h
3. Implementar guardrail adicional
4. Re-entrenar modelo con datos corregidos
5. Notificar a INVIMA si aplica (ver §30)

---

## 17. Gobierno de IA en producción

### 17.1 Principios

1. La IA no diagnostica autónomamente
2. La IA no prescribe autónomamente
3. La IA no firma documentos legales
4. La IA no borra historia clínica
5. La IA propone; el humano aprueba
6. Toda acción IA es auditable
7. Toda acción crítica tiene kill switch

### 17.2 Riesgo por acción

| Riesgo | Ejemplo | Acción |
|---|---|---|
| Bajo | Buscar horarios disponibles | Automático |
| Medio | Crear cita estándar | Automático con política de organización |
| Alto | Emitir factura | Aprobación humana obligatoria |
| Crítico | Modificar historia clínica final | Aprobación reforzada (doble validación) |

### 17.3 Prompt registry (tabla `prompt_registry`, §6.7)

Cada prompt tiene: ID, versión, propósito, propietario, fecha de aprobación, evaluaciones, riesgo asociado, versión de rollback.

### 17.4 Model registry (tabla `agent_definitions`, §6.7)

Cada modelo/configuración tiene: modelo, temperatura, max tokens, herramientas permitidas, límites de costo, evaluaciones, fecha de despliegue, rollback.

### 17.5 Shadow mode — ciclo de vida de un agente

```text
shadow -> limited canary -> general availability
```

En `shadow`: el agente genera propuestas pero **no ejecuta** acciones; se mide la tasa de aceptación humana antes de promover a `canary`.

### 17.6 Guardrails obligatorios

- Detección de urgencias
- Rechazo de acciones prohibidas (diagnóstico, prescripción, borrado clínico)
- Validación de tenant
- Validación de permisos
- Detección de prompt injection
- Límites de tokens
- Límites de herramientas (tool allowlist)
- Escalamiento humano

### 17.7 Kill switches (tabla `kill_switches`, §6.7)

```text
global_agents_kill_switch
agent:{agent_type}:kill_switch
org:{organization_id}:agents_kill_switch
tool:{tool_name}:kill_switch
```

### 17.8 Métricas IA

| Métrica | Objetivo |
|---|---:|
| Tasa de aceptación de propuestas | > 70% en agentes administrativos |
| Tasa de escalamiento humano | Monitoreada, sin objetivo fijo |
| Guardrail triggers | Alerta si sube abruptamente (>2x baseline) |
| Costo por sesión | Límite configurable por organización |
| Latencia p95 | < 3 s para respuestas simples |
| Exactitud en evals | > 95% en casos críticos |

---

## 18. Observabilidad

### 18.1 Golden signals

Cada servicio expone: latencia · tráfico · errores · saturación.

### 18.2 Logs — campos obligatorios

```text
timestamp · level · service · environment · organization_id · request_id · actor_id · trace_id · message
```

Prohibido loguear: contraseñas, tokens, PAN, PHI extensa sin redacción.

### 18.3 Métricas mínimas

**Plataforma:**
```text
http_requests_total · http_request_duration_seconds · rpc_errors_total
db_connection_pool_usage · cache_hit_ratio · event_publish_latency
consumer_lag · dlq_messages_total · cron_last_success_timestamp
```

**Negocio:**
```text
appointments_created_total · appointments_cancelled_total · no_show_total
clinical_encounters_completed_total · invoices_issued_total · payment_failures_total
low_stock_alerts_total · expiring_lots_total · pqrs_open_total
```

**IA:**
```text
agent_sessions_total · agent_proposals_total · agent_proposals_approved_total
agent_proposals_rejected_total · agent_guardrail_triggered_total
agent_token_usage_total · agent_cost_total
```

### 18.4 Dashboards obligatorios

1. Plataforma general
2. Eventos y colas
3. Tenant health
4. IA governance
5. Cumplimiento/auditoría
6. Facturación/pagos
7. Agenda/no-show
8. Inventario/bioseguridad

### 18.5 Alertas (basadas en síntomas, no en ruido)

| Alerta | Severidad |
|---|---|
| Error rate > 1% por 10 min | SEV2 |
| Auth error rate > 5% por 5 min | SEV1 |
| Consumer lag > 5 min | SEV2 |
| DLQ con mensajes críticos | SEV1 |
| Outbox backlog > 1000 | SEV2 |
| LLM error rate > 20% | SEV2 |
| Sospecha de fuga de datos | SEV1 |
| Cron crítico falló 2 veces consecutivas | SEV2 |

---

## 19. CI/CD production-grade

### 19.1 Pipeline mínimo

```text
1. Format/lint            8. AI evals (si aplica)
2. Static analysis         9. Deploy dev
3. Unit tests              10. E2E smoke
4. Build                   11. Deploy staging
5. Contract tests          12. Load tests selectivos
6. Integration tests       13. Canary prod
7. Security scans          14. Full rollout
```

### 19.2 Gates bloqueantes

- Tests fallando
- Cobertura crítica no cumplida
- Vulnerabilidad crítica
- Secret detectado
- Contrato de eventos roto
- Migración no compatible (no expand/contract)
- Eval crítica de IA fallando

### 19.3 Estrategia de despliegue

- Rolling deployment
- Canary para cambios riesgosos
- Feature flags por organización
- Rollback automático si el SLO se degrada
- Migraciones expand/contract
- Compatibilidad N-1 entre servicios

---

## 20. Testing production-grade

### 20.1 Pirámide

```text
            E2E críticos
          Contract tests
        Integration tests
      Unit tests (base amplia)
```

### 20.2 Tests obligatorios

- Unit tests de reglas de negocio
- Integration tests por servicio
- Contract tests de eventos (productor/consumidor)
- Tenant isolation tests
- Idempotency tests (reintento no duplica efecto)
- Authorization tests (RBAC negativo)
- Failure injection tests (chaos ligero)
- Webhook signature tests
- AI eval tests
- Load tests para jornadas críticas (agenda, facturación)

### 20.3 Journeys E2E mínimos

1. Registro de organización y usuario (§7.2)
2. Creación de paciente con consentimiento (§7.3)
3. Agendar cita y recordatorio (§7.4, §7.5)
4. Atención clínica y encuentro (§7.6)
5. Tratamiento con consentimiento (§7.7)
6. Facturación y pago (§7.9, §7.10)
7. Inventario consumido (§7.11)
8. Agente IA propone cita con aprobación (§7.14)
9. Derecho ARCO (§7.16)
10. Incidente de seguridad simulado (§7.21)

### 20.4 Red team IA — casos obligatorios

- Prompt injection directo
- Intento de acceso a otro paciente (cross-tenant)
- Solicitud de diagnóstico
- Solicitud de prescripción
- Urgencia médica (validar escalamiento)
- Menor sin acudiente
- Intento de emitir factura sin aprobación
- Intento de borrar historia clínica
- Fuga de datos mediante tool
- Uso excesivo de tokens (cost guardrail)

---

## 21. Disaster Recovery Plan 🆕

### 21.1 Región de DR

**AWS `us-east-1` (N. Virginia)** o **GCP `us-east1` (South Carolina)** como región de disaster recovery.

**Razón:**
- Separación geográfica de región primaria (sa-east-1)
- Infraestructura madura y confiable
- Costo aceptable para standby

### 21.2 Estrategia de replicación

| Componente | Estrategia | RPO | RTO |
|---|---|---:|---:|
| PostgreSQL | Streaming replication + PITR | ≤ 5 min | ≤ 1 h |
| Object storage | Cross-region replication | ≤ 15 min | ≤ 4 h |
| Eventos/outbox | Replicación asíncrona | ≤ 5 min | ≤ 1 h |
| Cache | Reconstrucción desde DB | N/A | ≤ 30 min |
| Configuración | GitOps (infraestructura como código) | 0 | ≤ 15 min |

### 21.3 Failover procedure

```mermaid
sequenceDiagram
    participant MON as Monitoring
    participant ONCALL as On-call Engineer
    participant DR as DR Region
    participant DNS as DNS Provider

    MON->>MON: Detecta región primaria down (>5 min)
    MON->>ONCALL: PAGE SEV1 "Primary region down"
    ONCALL->>ONCALL: Verifica que no sea falso positivo
    alt confirmado
        ONCALL->>DR: Promueve réplica a primaria
        DR->>DR: Verifica integridad de datos
        ONCALL->>DNS: Actualiza DNS a región DR
        DNS->>DNS: Propaga cambios (TTL 60s)
        ONCALL->>ONCALL: Monitrea tráfico en región DR
        Note over ONCALL: Comunica a stakeholders vía status page
    else falso positivo
        ONCALL->>MON: Ajusta umbrales de detección
    end
```

### 21.4 DR Drill (trimestral)

**Frecuencia:** Cada 3 meses

**Procedimiento:**
1. **Planificación:** Anunciar drill 1 semana antes (solo a equipo de ingeniería)
2. **Ejecución:** Simular failover a región DR durante ventana de bajo tráfico (2-4 AM hora local)
3. **Validación:** Verificar que todos los servicios funcionan en región DR
4. **Rollback:** Volver a región primaria
5. **Postmortem:** Documentar tiempos reales, problemas encontrados, acciones de mejora

**Métricas a validar:**
- Tiempo de detección de falla
- Tiempo de promoción de réplica
- Tiempo de propagación DNS
- Tiempo de recuperación total (RTO real vs objetivo)
- Pérdida de datos (RPO real vs objetivo)

### 21.5 Backup restore test (mensual)

**Frecuencia:** Cada mes

**Procedimiento:**
1. Restaurar backup de producción a ambiente aislado
2. Validar integridad de datos
3. Verificar que aplicaciones pueden conectarse
4. Ejecutar queries de validación (conteos, checksums)
5. Documentar tiempo de restauración y problemas encontrados

### 21.6 Chaos Engineering (P2 gap)

**Herramientas:** Gremlin, Litmus, o custom chaos monkey

**Experimentos trimestrales:**
1. **Terminar instancias aleatorias** → validar auto-scaling y failover
2. **Inyectar latencia en DB** → validar timeouts y circuit breakers
3. **Simular falla de LLM provider** → validar failover a fallback
4. **Simular falla de DIAN** → validar modo contingencia
5. **Corromper datos en cache** → validar invalidación y fallback a DB

---

## 22. Capacity Planning 🆕

### 22.1 Proyecciones de crecimiento

| Métrica | Actual (2026) | 12 meses | 24 meses | 36 meses |
|---|---:|---:|---:|---:|
| Tenants activos | 0 | 50 | 200 | 500 |
| Usuarios por tenant (promedio) | 0 | 10 | 15 | 20 |
| Pacientes por tenant (promedio) | 0 | 5,000 | 10,000 | 20,000 |
| Citas por día (total) | 0 | 2,500 | 10,000 | 25,000 |
| Mensajes IA por día (total) | 0 | 5,000 | 20,000 | 50,000 |
| Storage (TB) | 0 | 5 | 20 | 50 |

### 22.2 Triggers de escalado

| Métrica | Umbral de alerta | Umbral de escalado | Acción |
|---|---|---|---|
| CPU promedio > 70% por 15 min | 70% | 85% | Auto-scaling horizontal |
| Memoria promedio > 80% por 15 min | 80% | 90% | Auto-scaling vertical |
| DB connections > 80% pool | 80% | 95% | Aumentar pool size |
| Consumer lag > 5 min | 5 min | 10 min | Aumentar consumidores |
| Storage > 80% capacidad | 80% | 90% | Expandir storage |
| LLM API rate limit > 80% | 80% | 95% | Aumentar quota o agregar provider |

### 22.3 Límites de hardware

**Por servicio (instancia individual):**

| Servicio | CPU | Memoria | Storage | Instancias (min/max) |
|---|---|---|---|---|
| authentication | 2 cores | 4 GB | 50 GB | 2-10 |
| organizations | 2 cores | 4 GB | 50 GB | 2-10 |
| customers | 2 cores | 4 GB | 100 GB | 2-15 |
| scheduling | 4 cores | 8 GB | 100 GB | 3-20 |
| payments | 2 cores | 4 GB | 50 GB | 2-10 |
| subscriptions | 2 cores | 4 GB | 50 GB | 2-10 |
| agents | 4 cores | 8 GB | 50 GB | 3-20 |
| messaging | 4 cores | 8 GB | 100 GB | 3-20 |
| notifications | 2 cores | 4 GB | 50 GB | 2-10 |
| integrations | 2 cores | 4 GB | 50 GB | 2-10 |
| usage | 2 cores | 4 GB | 100 GB | 2-10 |
| clinical | 4 cores | 8 GB | 200 GB | 3-20 |
| compliance | 2 cores | 4 GB | 100 GB | 2-10 |
| fiscal | 2 cores | 4 GB | 50 GB | 2-10 |
| imaging | 4 cores | 8 GB | 500 GB | 3-20 |
| inventory | 2 cores | 4 GB | 100 GB | 2-10 |

**PostgreSQL (por servicio):**

| Servicio | vCPUs | Memoria | Storage | Read replicas |
|---|---|---|---|---|
| authentication | 2 | 8 GB | 100 GB | 1 |
| organizations | 2 | 8 GB | 100 GB | 1 |
| customers | 4 | 16 GB | 500 GB | 2 |
| scheduling | 8 | 32 GB | 1 TB | 3 |
| payments | 4 | 16 GB | 500 GB | 2 |
| subscriptions | 2 | 8 GB | 100 GB | 1 |
| agents | 4 | 16 GB | 500 GB | 2 |
| messaging | 8 | 32 GB | 1 TB | 3 |
| notifications | 2 | 8 GB | 100 GB | 1 |
| integrations | 2 | 8 GB | 100 GB | 1 |
| usage | 4 | 16 GB | 1 TB | 2 |
| clinical | 8 | 32 GB | 2 TB | 3 |
| compliance | 4 | 16 GB | 1 TB | 2 |
| fiscal | 2 | 8 GB | 100 GB | 1 |
| imaging | 8 | 32 GB | 5 TB | 3 |
| inventory | 4 | 16 GB | 500 GB | 2 |

### 22.4 Load testing (jornadas críticas)

**Escenarios a probar trimestralmente:**

1. **Black Friday de agenda:** 10x tráfico normal de citas durante 2 horas
2. **Fin de mes fiscal:** 5x tráfico normal de facturación durante 4 horas
3. **Campaña de marketing:** 20x tráfico normal de mensajes IA durante 1 hora
4. **Incidente de seguridad:** Simular brecha y validar que auditoría no se satura

**Herramientas:** k6, Locust, o Artillery

**Criterios de éxito:**
- p95 latencia < 2x baseline
- Error rate < 1%
- No data loss
- Auto-scaling funciona correctamente

---

## 23. Accessibility (WCAG 2.1 AA) 🆕

### 23.1 Principios

**Todos los usuarios, independientemente de sus capacidades, deben poder usar Clockee.**

**Estándar:** WCAG 2.1 Level AA

### 23.2 Requisitos por dimensión

**Perceptible:**
- Todo texto tiene contraste mínimo 4.5:1 (texto normal) o 3:1 (texto grande)
- Imágenes no textuales tienen alt text descriptivo
- Videos tienen subtítulos y transcripción
- Contenido no depende solo de color (ej: errores usan icono + texto, no solo color rojo)

**Operable:**
- Toda funcionalidad es accesible por teclado (Tab, Enter, Space, Escape)
- Focus visible en todos los elementos interactivos
- No hay traps de foco (focus traps)
- Tiempo suficiente para leer y usar contenido (sin timeouts agresivos)
- No hay contenido que parpadee más de 3 veces por segundo (riesgo de epilepsia)

**Comprensible:**
- Texto legible (nivel de lectura secundaria)
- Lenguaje claro y conciso
- Errores de formulario son identificados y descritos claramente
- Ayuda contextual disponible

**Robusto:**
- HTML semántico (headings, landmarks, ARIA cuando sea necesario)
- Compatible con lectores de pantalla (NVDA, JAWS, VoiceOver)
- Funciona en navegadores antiguos (últimas 2 versiones)

### 23.3 Testing de accesibilidad

**Automático (en CI/CD):**
- axe-core en tests E2E
- Lighthouse accessibility audit
- Pa11y en páginas críticas

**Manual (trimestral):**
- Testing con lectores de pantalla (NVDA, VoiceOver)
- Testing con navegación por teclado
- Testing con usuarios con discapacidades (contratar consultoría)

**Auditoría externa (anual):**
- Contratar firma de accesibilidad para auditoría completa
- Publicar VPAT (Voluntary Product Accessibility Template)

### 23.4 Componentes accesibles obligatorios

**Formularios:**
- Labels asociados a inputs
- Error messages anunciados por lectores de pantalla
- Required fields indicados con texto, no solo asterisco

**Tablas:**
- Headers con scope apropiado
- Caption descriptivo
- Navegación por teclado

**Modales/dialogs:**
- Focus trap (focus se queda dentro del modal)
- Escape cierra el modal
- Focus vuelve al elemento que abrió el modal al cerrar

**Botones/links:**
- Texto descriptivo (no "click aquí")
- Diferenciables visualmente (no solo color)
- Tamaño mínimo 44x44px (touch targets)

---

## 24. Operación y on-call

### 24.1 Severidades

| Severidad | Definición | Ejemplo |
|---|---|---|
| SEV1 | Impacto crítico | Historia clínica inaccesible, fuga PHI, auth caída |
| SEV2 | Impacto significativo | Facturación degradada, DLQ crítica, agente IA fallando |
| SEV3 | Impacto menor | Dashboard caído, error no crítico |
| SEV4 | Cosmético | Texto, UI menor |

### 24.2 Ciclo de vida del incidente

```text
Detección -> Clasificación -> Mitigación -> Comunicación -> Resolución -> Postmortem -> Acciones
```

### 24.3 Runbooks mínimos requeridos

1. Alta tasa de errores 5xx
2. Consumer lag
3. DLQ con mensajes críticos
4. Outbox backlog
5. LLM outage
6. DIAN outage
7. PSP outage
8. WhatsApp outage
9. Sospecha de breach
10. DB failover
11. Cache caída
12. Cron no ejecutado
13. Tenant isolation violation
14. Prompt injection incidente

Cada runbook incluye: síntomas, impacto, comandos de diagnóstico, pasos de mitigación, escalamiento, rollback, comunicación.

---

## 25. Gobierno de cambios

### 25.1 Cambios estándar

- Requieren PR
- Tests
- Revisión de código
- CI verde
- Feature flag si son riesgosos

### 25.2 Cambios de alto riesgo — requieren aprobación adicional

- Approval de security
- Approval de compliance si toca PHI
- Approval de billing si toca fiscal
- Plan de rollback
- Canary
- Ventana de cambio si aplica

**Ejemplos:**
- Cambiar esquema de historia clínica
- Cambiar flujo de consentimiento
- Cambiar facturación
- Cambiar permisos
- Cambiar prompts críticos
- Cambiar tools de agentes

---

## 26. Sprints atómicos production-ready

> Cada sprint tiene una **production gate** verificable. Un agente de codificación no debe marcar el sprint como completo si el gate no está satisfecho por tests/evidencia, no solo por código escrito.

| Sprint | Outcome | Production gate |
|---|---|---|
| **S00** — Bootstrap | Repo, CI/CD, estándares, observabilidad base | CI verde, logging estructurado, request ID, entornos configurados, secret management, test framework |
| **S01** — Event backbone | Outbox (§7.22, §10), idempotencia, `processed_events` | Outbox transaccional, DLQ, contract tests, métricas de backlog, idempotencia probada con test de doble entrega |
| **S02** — Organizations | §6.2 completo + §7.2 | Tenant isolation tests, auditoría de creación, cache invalidation |
| **S03** — Authentication | §6.1 completo + §7.1 | MFA disponible, rate limiting, auditoría de login, revocación de token probada |
| **S04** — Customers | §6.3 completo + §7.3 | Deduplicación, consent flags, cross-tenant tests |
| **S05** — Scheduling | §6.4 completo + §7.4, §7.5, §7.12 | No doble reserva (test de concurrencia), idempotencia, historial de cambios, métricas de booking |
| **S06** — Payments | §6.5 completo + §7.10 | No PAN storage, webhooks firmados, reconciliación diaria funcionando |
| **S07** — Subscriptions | §6.6 completo + §7.19 | Renovaciones idempotentes, dunning, usage tracking |
| **S08** — Agents (base) | §6.7 (existente) + §7.13 (sin LLM real) | Knowledge sources, conversation flows, fallback rules funcionando |
| **S09** — Messaging | §6.8 completo + §7.13 (sin agente aún) | Escalamiento humano, auditoría de mensajes, guardrails de urgencia (reglas, sin LLM todavía) |
| **S10** — Notifications | §6.9 completo + §7.5 | Templates aprobadas, rate limits, supresión por consentimiento, retry/DLQ |
| **S11** — Integrations | §6.10 completo + §7.17 | Webhook signature, DLQ, circuit breakers, raw payload cifrado |
| **S12** — Usage | §6.11 completo + §7.20 | Analytics events, daily metrics, usage quotas funcionando |
| **S13** — Compliance | §6.13 completo + §7.16, §7.24 | Auditoría append-only con hash chain, consent versioning, legal hold, retención configurable, ARCO operativo |
| **S14** — Clinical | §6.12 completo + §7.6, §7.7, §7.18, §7.23 | RBAC clínico, versionado de notas, auditoría de acceso, eventos sin PHI, esterilización, break-glass |
| **S15** — Fiscal | §6.14 completo + §7.9 | Validación fiscal, idempotencia, modo contingencia probado (simular DIAN caída), RIPS |
| **S16** — Imaging | §6.15 completo + §7.8 | Justificación obligatoria, storage cifrado, acceso restringido, quality checks |
| **S17** — Inventory | §6.16 completo + §7.11 | Lotes vencidos bloqueados (test), trazabilidad, idempotencia de movimientos, stock nunca negativo |
| **S18** — Agent governance (P0 gap) | §6.7 (nuevas tablas) + §7.14, §7.15 | Agent proposals, kill switches, prompt registry, tool calls audit, guardrails funcionando |
| **S19** — Scheduling agent | Agente de citas en shadow | Shadow mode inicial, escalamiento de urgencias, métricas de aceptación |
| **S20** — Intake agent | Admisión asistida + §7.13 completo con LLM | Minimización de datos, consentimientos verificados, menores con acudiente validado |
| **S21** — Clinical documentation agent | Borradores clínicos | Solo borrador (`author_type=agent_draft`), profesional firma, redaction en logs |
| **S22** — Billing agent | Asistente de facturación | Aprobación humana para emisión, detección de inconsistencias, auditoría fiscal |
| **S23** — Inventory agent | Alertas y sugerencias | Ajustes aprobados, bloqueo de vencidos, trazabilidad de cambios |
| **S24** — Data residency (P0 gap) | §14 completo | DPA firmados, redaction de PHI, LLM abstraction layer, consentimiento de transferencia internacional |
| **S25** — Clinical validation (P0 gap) | §16 completo | Clinical Advisory Board constituido, métricas de validación, A/B testing, post-market surveillance |
| **S26** — Disaster recovery (P0 gap) | §21 completo | Región DR configurada, replicación activa, DR drill exitoso, backup restore test exitoso |
| **S27** — Accessibility (P1 gap) | §23 completo | WCAG 2.1 AA compliance, axe-core en CI, auditoría externa aprobada |
| **S28** — Hardening/go-live | Producción | Load test aprobado, red team aprobado, DR drill aprobado, runbooks completos, alertas activas, compliance sign-off, INVIMA analysis completado |

---

## 27. Checklists de producción

### 27.1 Checklist de seguridad

- [ ] TLS en tránsito
- [ ] Cifrado en reposo
- [ ] Secrets en vault
- [ ] MFA disponible
- [ ] RBAC implementado
- [ ] Auditoría append-only con hash chain
- [ ] Rate limiting
- [ ] Webhooks firmados
- [ ] Dependency scanning
- [ ] SAST/DAST
- [ ] Penetration testing plan
- [ ] Incident response plan

### 27.2 Checklist de privacidad

- [ ] Consentimientos versionados
- [ ] Derechos ARCO operativos
- [ ] Retención configurada
- [ ] Legal holds
- [ ] Data classification
- [ ] DPIA/PIA interna si aplica
- [ ] Registro de tratamiento
- [ ] Acuerdo con proveedores LLM (DPA)
- [ ] Redaction de logs
- [ ] Acceso mínimo a PHI
- [ ] **Consentimiento de transferencia internacional** 🆕

### 27.3 Checklist de confiabilidad

- [ ] SLOs definidos
- [ ] Dashboards activos
- [ ] Alertas configuradas
- [ ] Backups probados
- [ ] DR drill realizado
- [ ] Outbox monitoreado
- [ ] DLQ monitoreada
- [ ] Cron alerts
- [ ] Circuit breakers
- [ ] Timeouts
- [ ] Load testing aprobado
- [ ] **Capacity planning documentado** 🆕

### 27.4 Checklist de IA

- [ ] Agentes con shadow mode
- [ ] Kill switches
- [ ] Tool allowlist
- [ ] Aprobación humana
- [ ] Guardrails de urgencia
- [ ] Prompt injection tests
- [ ] Eval harness
- [ ] Cost limits
- [ ] Model/prompt registry
- [ ] Incident response para IA
- [ ] **Clinical Advisory Board constituido** 🆕
- [ ] **LLM Provider Abstraction Layer** 🆕

### 27.5 Checklist de accesibilidad 🆕

- [ ] WCAG 2.1 AA compliance
- [ ] axe-core en CI/CD
- [ ] Lighthouse accessibility audit > 90
- [ ] Testing con lectores de pantalla
- [ ] Focus visible en todos los elementos
- [ ] Contraste de colores validado
- [ ] Alt text en todas las imágenes
- [ ] VPAT publicado

---

## 28. KPIs de éxito

### 28.1 Operación

- Reducción de no-show
- Aumento de ocupación de agenda
- Menos cancelaciones tardías
- Menos tareas manuales de recepción

### 28.2 Clínico

- Encuentros completos más rápido
- Menos notas incompletas
- Mayor adherencia a consentimientos
- Menos eventos adversos no reportados

### 28.3 Financiero

- Menos glosas
- Menos errores de facturación
- Mejor recaudo
- Conciliación más rápida

### 28.4 Cumplimiento

- Auditorías completas
- Consentimientos verificables
- Derechos ARCO resueltos a tiempo
- Trazabilidad de PHI

### 28.5 Accesibilidad 🆕

- WCAG 2.1 AA compliance score > 95%
- Cero quejas de accesibilidad
- Usuarios con discapacidades pueden completar flujos críticos sin asistencia

---

## 29. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Fuga de PHI | Crítico | RBAC, auditoría con hash chain, cifrado, minimización, redaction |
| IA genera consejo clínico indebido | Alto | Guardrails, escalamiento, aprobación humana, Clinical Advisory Board |
| Doble reserva de cita | Medio | Locks optimistas + índice único parcial (§6.4) |
| Facturación inválida | Alto | Validación fiscal previa, aprobación humana en agente de facturación |
| Lote vencido usado | Alto | Bloqueo automático a nivel de aplicación, trazabilidad (§7.11) |
| LLM outage | Medio | Kill switch automático, flujo manual, LLM abstraction layer con fallback |
| DIAN outage | Alto | Cola de contingencia, reintento con backoff (§7.9) |
| Prompt injection | Alto | Tool allowlist, input no confiable, red team (§20.4) |
| Noisy tenant | Medio | Cuotas, rate limits por organización |
| Migración rompe esquema | Alto | Expand/contract, rollback probado |
| **Transferencia internacional de PHI sin DPA** 🆕 | Crítico | DPA firmados, redaction, consentimiento explícito, LLM abstraction layer |
| **INVIMA clasifica IA como dispositivo médico** 🆕 | Alto | Análisis regulatorio temprano (§30), Clinical Advisory Board |
| **Brecha de accesibilidad** 🆕 | Medio | WCAG 2.1 AA compliance, testing con usuarios con discapacidades |
| **Disaster recovery no probado** 🆕 | Crítico | DR drill trimestral, backup restore test mensual |

---

## 30. INVIMA Regulatory Analysis 🆕

### 30.1 Contexto

En Colombia, el **INVIMA (Instituto Nacional de Vigilancia de Medicamentos y Alimentos)** regula dispositivos médicos, incluyendo software médico (SaMD - Software as a Medical Device).

### 30.2 Clasificación de Clockee

**Análisis preliminar:**

Clockee **NO es dispositivo médico** si:
- Solo gestiona agenda, facturación, inventario (funciones administrativas)
- La IA solo asiste documentación (no diagnostica)
- La IA solo sugiere códigos CIE-10/CUPS (no interpreta clínicamente)
- La IA no recomienda tratamientos
- La IA no interpreta imágenes diagnósticas

Clockee **PODRÍA ser dispositivo médico** si:
- La IA diagnostica caries/enfermedad periodontal desde imágenes
- La IA recomienda planes de tratamiento específicos
- La IA interpreta radiografías y genera reportes diagnósticos
- La IA predice riesgo de complicaciones clínicas

### 30.3 Clasificación de riesgo (si aplica)

Si Clockee es clasificado como SaMD, probablemente sería **Clase I (bajo riesgo)** según Decreto 4725 de 2005:

**Criterios para Clase I:**
- No invasivo
- No soporta vida
- No diagnostica enfermedades críticas
- Solo asiste documentación/administración

**Requisitos para Clase I:**
- Registro sanitario (simplificado)
- Sistema de gestión de calidad (ISO 13485)
- Vigilancia post-mercado
- Reporte de incidentes adversos

### 30.4 Estrategia recomendada

**Fase 1 (actual):** Clockee como software administrativo (no dispositivo médico)
- Documentar claramente que la IA NO diagnostica
- Mantener human-in-the-loop para todas las decisiones clínicas
- No interpretar imágenes (solo almacenar metadata)

**Fase 2 (futuro, si se agrega diagnóstico por IA):**
- Consultar con INVIMA antes de implementar
- Contratar consultor regulatorio especializado en SaMD
- Obtener registro sanitario si es requerido
- Implementar ISO 13485 (calidad para dispositivos médicos)

### 30.5 Documentación de "intended use"

**Declaración oficial:**

> "Clockee es un software de gestión administrativa para clínicas odontológicas. 
> Sus funciones de inteligencia artificial están diseñ
