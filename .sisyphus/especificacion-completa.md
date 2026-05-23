# Clockee — Especificación Completa del Sistema

> **Versión:** 1.0  
> **Fecha:** 22 Mayo 2026  
> **Propósito:** Especificación detallada de procesos, definición del SaaS, y diseño de la nueva implementación con Revenue AI Agents.

---

## Índice

1. [Visión General del Sistema](#1-visión-general-del-sistema)
2. [Especificación Detallada de Cada Proceso](#2-especificación-detallada-de-cada-proceso)
   - [2.1 Booking (Reserva)](#21-booking-reserva)
   - [2.2 Pre-Booking Engagement](#22-pre-booking-engagement)
   - [2.3 Payment & Deposits](#23-payment--deposits)
   - [2.4 Reminders & Notifications](#24-reminders--notifications)
   - [2.5 Check-in & Arrival](#25-check-in--arrival)
   - [2.6 Service Delivery & Upsell](#26-service-delivery--upsell)
   - [2.7 Post-Service Follow-up](#27-post-service-follow-up)
   - [2.8 No-Show & Late Cancellation Recovery](#28-no-show--late-cancellation-recovery)
   - [2.9 Customer Reactivation](#29-customer-reactivation)
   - [2.10 Waitlist Management](#210-waitlist-management)
   - [2.11 Reviews & Reputation](#211-reviews--reputation)
   - [2.12 Membership & Packages Management](#212-membership--packages-management)
   - [2.13 Referral Program](#213-referral-program)
   - [2.14 Staff & Resource Optimization](#214-staff--resource-optimization)
   - [2.15 Multi-Channel Communication](#215-multi-channel-communication)
   - [2.16 Business Intelligence & Analytics](#216-business-intelligence--analytics)
3. [Definición del SaaS](#3-definición-del-saas)
4. [Diseño de la Nueva Implementación](#4-diseño-de-la-nueva-implementación)
5. [Arquitectura de Revenue AI Agents](#5-arquitectura-de-revenue-ai-agents)

---

## 1. Visión General del Sistema

Clockee es una plataforma SaaS todo-en-uno para **negocios de servicios con cita previa** (salones, clínicas, spas, centros de estética, consultorios, gimnasios, estudios de tatuajes, etc.) que combina:

- **Core Operations**: Booking, scheduling, payments, CRM, inventory, staff management
- **Revenue AI Agents**: Agentes autónomos que gestionan, optimizan y automatizan cada punto de contacto del ciclo de vida del cliente
- **Multi-channel Communication**: WhatsApp, Instagram, Telegram, Messenger, Web, Email, SMS
- **Business Intelligence**: Analytics predictivos, detección de patrones, recomendaciones

### Stack Tecnológico Actual

| Capa | Tecnología |
|------|-----------|
| Backend Framework | Encore.go (Go 1.25) |
| Frontend | React 19 + TypeScript 6 + Vite 6 |
| Base de Datos | PostgreSQL (una DB por servicio) |
| AI Agents Framework | Google ADK (Agent Development Kit) + LangChain |
| LLM Models | Gemini 2.5 (existente), OpenAI GPT (planificado) |
| Mensajería | WhatsApp/Instagram/Telegram/Messenger/Web |
| Pagos | Stripe Connect |
| UI | Tailwind CSS v4, Base UI, shadcn |
| Event Bus | Encore Pub/Sub (8 topics, 60+ event types) |

---

## 2. Especificación Detallada de Cada Proceso

### 2.1 Booking (Reserva)

#### Estado Actual
- **API Endpoints**: `POST /appointments`, `GET /scheduling/availability`, multiple endpoints for locations/services/staff CRUD
- **Frontend**: `CalendarPage`, `SchedulingPage`, `useAppointments` hook
- **DB Schema**: `appointments` table con FK a customers, services, staff, locations; availability con GiST exclusion; waiting list; group appointments
- **Agents**: Existe `appointmentAgent` con 6 tools para CRUD de appointments vía AI

#### Proceso Actual (sin AI agents)
1. Cliente visita booking page o llama
2. Staff manualmente busca disponibilidad
3. Staff crea appointment en el sistema
4. Se envía confirmación manual
5. Staff gestiona cambios/cancelaciones manualmente

#### Proceso con AI Agents (FULL AUTOMATION)
1. **AI Booking Agent** recibe solicitud vía WhatsApp/Web/Instagram
2. Cliente expresa intención en lenguaje natural ("Quiero una cita para corte de cabello este jueves a las 3pm")
3. Agent extrae: servicio, fecha, hora, staff preferido, ubicación
4. **Agent ejecuta**: `checkAvailability()` → si hay slot → `createAppointment()` → `sendConfirmation()`
5. Si no hay slot: ofrece alternativas automáticamente (otros horarios, otro staff, waitlist)
6. Si requiere depósito: **Payment Agent** cobra antes de confirmar
7. Si requiere aprobación humana (cliente nuevo, alto valor): HITL → notifica a staff

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Booking Agent** | Captura, procesa y confirma reservas | **Total** — booking simple |
| **Payment Agent** | Procesa depósitos y pagos | **Total** — pagos estándar |
| **Coordinator Agent** | Enruta solicitudes complejas a staff | **HITL** — edge cases |
| **Knowledge Agent** | Responde dudas sobre servicios/precios antes de reservar | **Total** |

#### Human-in-the-Loop Puntos
- Cliente nuevo sin historial → staff debe aprobar
- Booking de alto valor ($500+) → staff verifica
- Múltiples servicios con conflictos de tiempo → staff resuelve
- Solicitud de customización fuera de catálogo → staff maneja

#### Métricas Clave
- % de bookings creados completamente por AI (target: >80%)
- Tiempo de booking: actual (5-10 min) → target (<30 seg)
- Tasa de conversión booking visit → booking confirmado

---

### 2.2 Pre-Booking Engagement

#### Estado Actual
- No existe un proceso automatizado de pre-booking
- Depende de iniciativas manuales de marketing

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Re-engagement Agent** detecta clientesinactivos (>60 días)
2. Calcula score de probabilidad de re-engagement (basado en histórico, frecuencia, última visita, valor)
3. Selecciona canal óptimo (Whatsapp > Email > SMS según engagement histórico)
4. Genera mensaje personalizado {"Hola [Name], hace tiempo no te vemos! Tenemos un 15% desc. en [servicio favorito] esta semana"}
5. Si cliente responde → **Booking Agent** toma el control para agendar
6. Si no responde en 48h → sigue con otro canal o espera 7 días

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Re-engagement Agent** | Detecta, calcula y ejecuta campañas de recuperación | **Total** |
| **Booking Agent** | Captura la reserva cuando el cliente responde | **Total** |
| **Analytics Agent** | Calcula scores y predice mejor momento/ canal | **Total** |

#### Human-in-the-Loop Puntos
- Cliente VIP ($10k+ histórico) → campaña revisada por staff
- Ofertas superiores al 30% descuento → aprobación de manager

---

### 2.3 Payment & Deposits

#### Estado Actual
- **API Endpoints**: `POST /payments`, `POST /refunds`, Stripe webhook endpoint
- **DB Schema**: `payments`, `orders`, `order_items`, `refunds`, `promo_codes`, `invoices`
- **Reglas de negocio**: promo code validation, refund total validation, 30-day revenue summary, Stripe webhook idempotency
- **DB Triggers**: `pay_check_refund_total()` evita over-refunding

#### Proceso Actual
1. Staff cobra manualmente al completar servicio
2. Stripe webhook procesa confirmaciones
3. Reembolsos se procesan manualmente

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Al hacer booking**: **Payment Agent** calcula monto (servicio + extras - descuentos - créditos)
2. Si requiere depósito: agent solicita pago, espera confirmación Stripe
3. Si pago falla: agent notifica, ofrece método alternativo, reintenta 2x
4. Si pago exitoso: agent confirma booking, genera recibo digital
5. **Post-servicio**: agent procesa cobro del saldo restante automáticamente
6. **Reembolsos**: agent evalúa elegibilidad (política de cancelación), calcula monto, procesa
7. **Promo codes**: agent valida y aplica automáticamente

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Payment Agent** | Procesa pagos, depósitos, reembolsos | **Total** |
| **Booking Agent** | Coordina con Payment Agent en booking flow | **Total** |
| **Analytics Agent** | Detecta patrones de fraude/chargeback | **HITL** |

#### Human-in-the-Loop Puntos
- Reembolsos fuera de política (late cancellation sin penalidad) → staff decide
- Chargebacks/disputas → staff maneja
- Transacciones sospechosas (montos inusuales, múltiples intentos fallidos) → alerta a staff
- Reembolsos parciales complejos → staff calcula

#### Métricas Clave
- % pagos procesados automáticamente (target: >95%)
- Tiempo de procesamiento de reembolso: actual (1-3 días) → target (<5 min)
- Tasa de fallo de pago en booking flow

---

### 2.4 Reminders & Notifications

#### Estado Actual
- **API Endpoints**: 25+ endpoints para notificaciones, templates, schedules, push tokens, SSE streaming
- **DB Schema**: `notifications`, `notification_schedules`, `communication_templates`, `notification_preferences`, `push_device_tokens`, `notification_log` (particionado por mes)
- **Existing**: 14 tipos de templates (confirmation, reminder, cancellation, follow_up, review_request, etc.)
- **Pub/Sub**: Se suscribe a eventos de scheduling/pagos/org para enviar notificaciones
- **SSE**: Streaming en tiempo real para notificaciones in-app
- **Cron**: `notif_get_pending_schedules()` batch processing

#### Proceso Actual
- Sistema de recordatorios basado en cron + templates fijos
- Notificaciones multicanal (email, SMS, push, in-app)
- Programación de recordatorios configurable

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Al crear booking**: **Reminder Agent** programa cadena de recordatorios optimizada:
   - T-7 días: recordatorio suave + oferta de añadir servicios
   - T-3 días: confirmación + enlace para reprogramar
   - T-24h: recordatorio fuerte con indicaciones (dirección, qué llevar)
   - T-2h: "Tu cita es en 2 horas" + check-in link
2. **Optimización dinámica**: Agent ajusta timing basado en:
   - Historial de no-show del cliente
   - Valor de la cita (más recordatorios para citas caras)
   - Canal preferido del cliente
   - Hora del día más efectiva históricamente
3. **Si cliente no confirma** tras recordatorio T-3d: agent intenta otros canales
4. **Si confirma cancelación**: agent ofrece reprogramar inmediatamente
5. **Post-servicio**: agent envía resumen, recibo, encuesta

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Reminder Agent** | Programa y optimiza cadena de recordatorios | **Total** |
| **Notification Agent** | Ejecuta envío multicanal con tracking | **Total** |
| **Booking Agent** | Reprograma si cliente cancela por reminder | **Total** |

#### Human-in-the-Loop Puntos
- (ninguno) — proceso completamente automatizable
- Configuración de políticas de recordatorios por el negocio (preferencias)

#### Métricas Clave
- Tasa de no-show reducida (target: <5%)
- Tasa de apertura de recordatorios por canal
- Tasa de reprogramación exitosa tras reminder
- Cancelaciones convertidas en reprogramación

---

### 2.5 Check-in & Arrival

#### Estado Actual
- No existe proceso de check-in digital
- Staff verifica llegada manualmente y marca asistencia

#### Proceso con AI Agents (FULL AUTOMATION)
1. **T-2h**: Agent envía link de check-in
2. **Al llegar**: Cliente hace check-in vía QR/link/geolocalización
3. **Agent detecta llegada** → notifica a staff → marca appointment como "arrived"
4. **Si cliente no check-in y pasó la hora**: Agent activa **Recovery Agent** (ver 2.8)
5. **Late arrival** (<15 min): Agent notifica a staff, ajusta servicio si es posible
6. **Si hay waitlist**: Agent libera slot si no se presentó, notifica a waitlist

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Check-in Agent** | Gestiona llegada digital, notifica staff | **Total** |
| **Recovery Agent** | Maneja no-shows y late arrivals | **Total** |
| **Waitlist Agent** | Libera slots y notifica a waitlist | **Total** |

#### Human-in-the-Loop Puntos
- (ninguno) — completamente automatizable

---

### 2.6 Service Delivery & Upsell

#### Estado Actual
- No existe sistema de upsell automatizado
- Staff ofrece upsells manualmente durante el servicio

#### Proceso con AI Agents (HYBRID)
1. **Pre-servicio**: **Upsell Agent** analiza historial del cliente + servicios actuales
2. Sugiere upsells personalizados al staff en tiempo real:
   - "Cliente siempre compra producto X después de [servicio actual]"
   - "Cliente no ha probado [nuevo servicio] — ofrecer combo descuento"
   - "Cliente tiene créditos de membresía sin usar"
3. Agent genera guión de venta para staff (vía dashboard móvil)
4. **Staff ejecuta** el upsell (HITL)
5. **Post-servicio**: Agent registra resultado (aceptado/rechazado) para aprender
6. **Si acepta**: Agent crea booking adicional o añade item a orden

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Upsell Agent** | Analiza y recomienda upsells personalizados | **Total** (recomendación) |
| **Booking Agent** | Crea booking adicional si acepta upsell | **Total** |
| **Analytics Agent** | Mide efectividad de upsells y mejora modelos | **Total** |

#### Human-in-the-Loop Puntos
- **Staff ejecuta la venta** — esto es HITL deliberado
- Upsells de alto valor ($200+) requieren aprobación manager

#### Métricas Clave
- Tasa de conversión de upsells recomendados
- Revenue incremental por cliente por visita
- % de upsells aceptados

---

### 2.7 Post-Service Follow-up

#### Estado Actual
- No existe follow-up automatizado post-servicio
- Ocasionalmente staff envía mensajes manuales

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Inmediatamente post-servicio**: Agent envía:
   - Resumen del servicio + recibo digital
   - Link para review (Google/Trustpilot)
   - Sugerencia de próximo servicio basada en frecuencia óptima
2. **+3 días**: Agent pregunta por resultados/satisfacción
3. **+7 días**: Agent ofrece agendar próximo servicio (con descuento fidelidad si aplica)
4. **+14 días**: Si es servicio recurrente (corte de cabello cada 4 semanas): Agent agenda próxima cita automáticamente
5. **+30 días**: Agent envía contenido educativo relacionado al servicio (tips, cuidados)
6. **Si cliente responde con queja**: Agent escala inmediatamente a staff (HITL)

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Follow-up Agent** | Ejecuta secuencia post-servicio | **Total** |
| **Booking Agent** | Agenda próxima cita automática | **Total** |
| **Review Agent** | Solicita reviews | **Total** |

#### Human-in-the-Loop Puntos
- Quejas o feedback negativo → escalado a staff inmediatamente
- Solicitud de cambio de servicio por cliente → staff evalúa

---

### 2.8 No-Show & Late Cancellation Recovery

#### Estado Actual
- **DB Schema**: `cancellation_reasons`, `refund_eligible` flag, business rules for cancelation policies
- **API**: Business rules CRUD, appointment cancel endpoint
- Proceso manual: staff marca no-show, decide si cobrar o no

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Detectar no-show**: **Recovery Agent** detecta que pasó la hora sin check-in
2. Ejecuta protocolo:
   - Espera 15 min (grace period)
   - Si no hay check-in → marca como no-show
   - Cobra penalidad (si aplica según política del negocio)
   - Libera el slot
3. **Contacto inmediato**: Agent envía mensaje:
   - "Lamentamos que no pudieras asistir. Te hemos aplicado un cargo de $X según nuestra política de cancelación."
   - "¿Te gustaría reprogramar?" (con enlace directo)
4. **Si cliente contesta**: Agent agenda reprogramación sin fricción
5. **Late cancellation** (<24h): Agent evalúa si cobrar penalidad según:
   - Historial del cliente (primera vez vs. reincidente)
   - Política del negocio
   - Razón de cancelación
6. **Clientes reincidentes** (3+ no-shows): Agent los marca como "high risk" — requiere depósito completo para futuras citas

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Recovery Agent** | Gestiona todo el flujo post-no-show | **Total** |
| **Payment Agent** | Procesa cargos por no-show | **Total** |
| **Booking Agent** | Reprograma citas | **Total** |
| **Analytics Agent** | Identifica patrones de no-show para prevención | **Total** |

#### Human-in-the-Loop Puntos
- Exención de penalidad por razones excepcionales (emergencia médica comprobada) → staff decide
- Clientes VIP con no-show → staff decide si cobrar
- Reincidentes de alto valor → staff decide blocking o no

#### Métricas Clave
- Tasa de no-show (target: <5%)
- % de no-shows convertidos en reprogramación
- Revenue recuperado por penalidades
- Clientes high-risk identificados preventivamente

---

### 2.9 Customer Reactivation

#### Estado Actual
- No existe proceso de reactivación automatizado
- Clientes inactivos no reciben seguimiento

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Analytics Agent** detecta cohortes de clientes en riesgo de churn:
   - Sin visita en 30/60/90 días (según frecuencia típica del servicio)
   - Disminución en frecuencia de visitas
   - Feedback negativo reciente
   - Cancelaciones frecuentes
2. **Reactivation Agent** ejecuta campañas segmentadas por canal y oferta:
   - **Alto valor, 30d inactivo**: WhatsApp personalizado + descuento fidelidad
   - **Medio valor, 60d inactivo**: Email con contenido + oferta genérica
   - **Bajo valor, 90d inactivo**: SMS con oferta agresiva
   - **Churn confirmado** (sin actividad 6+ meses): Email de "te extrañamos" con oferta de bienvenida
3. **A/B testing automático**: Agent itera sobre subject lines, ofertas, canales
4. **ROI tracking**: Agent calcula costo de campaña vs. revenue recuperado
5. **Si cliente responde**: **Booking Agent** captura la reserva inmediatamente

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Reactivation Agent** | Diseña y ejecuta campañas de recuperación | **Total** |
| **Analytics Agent** | Identifica clientes en riesgo y predice churn | **Total** |
| **Booking Agent** | Captura booking cuando cliente responde | **Total** |

#### Human-in-the-Loop Puntos
- Ofertas superiores al 50% descuento → staff aprueba
- Campañas a clientes VIP ($10k+) → staff revisa antes de enviar

#### Métricas Clave
- Tasa de reactivación por cohorte
- Costo de adquisición vs. reactivación
- Revenue recuperado vs. campañas
- Predicción de churn accuracy

---

### 2.10 Waitlist Management

#### Estado Actual
- **DB Schema**: `waitlist_entries` con position-based ordering, expiry
- **API**: `POST /waitlist`, `GET /waitlist`, waitlist entry CRUD
- Proceso manual: staff añade clientes a waitlist, llama cuando hay slot

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Cuando no hay disponibilidad**: **Booking Agent** ofrece waitlist automáticamente
2. **Waitlist Agent** gestiona la lista con priorización inteligente:
   - Clientes VIP saltan al frente (configurable)
   - Clientes con membresía tienen prioridad
   - Se considera preferencia de horario/staff
3. **Cuando se libera un slot**: Agent calcula mejor candidato según:
   - Posición en waitlist
   - Preferencia de horario (solo notificar si le funciona)
   - Distancia del local (para servicios presenciales)
   - Última vez contactado
4. **Notificación automática**: Agent envía mensaje con slot disponible + tiempo límite para confirmar (15 min)
5. **Si confirma**: Agent crea booking inmediatamente
6. **Si rechaza/no responde**: Agent pasa al siguiente candidato
7. **Tracking**: Agent mide tasas de conversión de waitlist

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Waitlist Agent** | Gestiona waitlist inteligente | **Total** |
| **Booking Agent** | Crea booking cuando waitlist se convierte | **Total** |
| **Notification Agent** | Envía notificaciones de slot disponible | **Total** |

#### Human-in-the-Loop Puntos
- (ninguno) — completamente automatizable

#### Métricas Clave
- Tasa de conversión waitlist → booking (target: >40%)
- Tiempo promedio de espera en waitlist
- % de slots recuperados vía waitlist

---

### 2.11 Reviews & Reputation

#### Estado Actual
- **DB Schema**: `reviews` table con rating 1-5
- **API**: `GET /reviews`, create review endpoints
- **Events**: `EventReviewRequested`, `EventReviewSubmitted`, `EventReviewResponded`
- No hay automatización de solicitud de reviews

#### Proceso con AI Agents (HYBRID)
1. **Post-servicio inmediato**: **Review Agent** solicita review:
   - Cliente satisfecho (>80% score en follow-up): Link a Google/Trustpilot
   - Canal óptimo según engagement histórico
   - Timing óptimo (1-3h post-servicio)
2. **Review positiva** (4-5 estrellas): Agent agradece automáticamente, pide compartir en redes
3. **Review negativa** (<4 estrellas): **HITL inmediato**:
   - Agent alerta a staff con resumen y sugerencia de respuesta
   - Staff responde personalmente (HITL)
   - Agent ofrece descuento de recuperación si aplica
4. **Respuesta a reviews**: Agent genera borrador de respuesta para staff aprobar
5. **Analytics**: Agent monitorea reputación online, detecta tendencias

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Review Agent** | Solicita y gestiona reviews | **Automático + HITL** |
| **Analytics Agent** | Monitorea reputación y tendencias | **Total** |

#### Human-in-the-Loop Puntos
- **Respuesta a reviews negativas** — staff redacta respuesta personal
- Aprobación de borrador de respuesta generado por AI
- Ofrecimiento de descuento de recuperación

#### Métricas Clave
- Tasa de solicitud → review publicada
- Rating promedio
- % de reviews respondidas
- ROI de programa de reviews

---

### 2.12 Membership & Packages Management

#### Estado Actual
- **DB Schema**: `plans`, `memberships`, `membership_benefits`, `packages`, `customer_memberships`, `customer_packages`
- **API**: 30+ endpoints para planes, membresías, paquetes, beneficios
- **Events**: Subscription/payment events
- **Cron**: Procesa paquetes expirados cada hora
- **Triggers**: Balance tracking, usage increment

#### Proceso Actual
- Staff vende membresías/paquetes manualmente
- Uso de sesiones se registra manualmente
- Renovaciones se procesan automáticamente por Stripe

#### Proceso con AI Agents (HYBRID)
1. **Recomendación inteligente**: **Upsell Agent** recomienda membresía/paquete óptimo basado en:
   - Historial de frecuencia y servicios
   - Gasto promedio mensual
   - Ahorro potencial vs. pago por servicio
2. **Auto-renewal management**: Agent maneja ciclo de vida:
   - T-7 días renovación: notifica beneficios usados vs. disponibles
   - T-3 días: ofrece upgrade/downgrade según patrón de uso
   - T-1 día: procesa renovación
   - Si falla pago: intenta 3x con diferentes métodos
3. **Package balance alerts**: Agent notifica cuando quedan pocas sesiones
4. **Expiration management**: Agent ofrece extensión o recarga antes de expirar
5. **Membership tier optimization**: Agent sugiere cambio de tier cuando patrón de uso cambia

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Membership Agent** | Gestiona membresías y paquetes | **Total** |
| **Upsell Agent** | Recomienda membresías óptimas | **Total** |
| **Payment Agent** | Procesa pagos de renovación | **Total** |

#### Human-in-the-Loop Puntos
- Cambios de tier excepcionales (fuera de lo recomendado) → staff aprueba
- Términos personalizados (no estándar) → staff configura
- Clientes con impago recurrente → staff decide suspender

#### Métricas Clave
- Retención de membresías (target: >85%)
- Upgrade rate a tiers superiores
- Package utilization rate
- Revenue recurrente (MRR/ARR)

---

### 2.13 Referral Program

#### Estado Actual
- **DB Schema**: `referrals` table con reward types y tracking
- Sin automatización de programa de referidos

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Post-servicio (cliente satisfecho)**: Agent identifica momento óptimo para pedir referido
2. Genera enlace de referido único + código promocional
3. **Si referido reserva**: Agent:
   - Otorga crédito/recompensa al referidor
   - Da descuento de bienvenida al referido
   - Tracking de cadena de referidos (quién trajo a quién)
4. **Re-engagement de referidos**: Agent notifica cuando referido completa su primera visita

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Referral Agent** | Gestiona todo el programa de referidos | **Total** |
| **Analytics Agent** | Mide efectividad del programa | **Total** |

#### Human-in-the-Loop Puntos
- (ninguno) — completamente automatizable

---

### 2.14 Staff & Resource Optimization

#### Estado Actual
- **DB Schema**: `staff`, `staff_pools`, `staff_pool_members`, `staff_assignment_state`, `availabilities`
- **Round-robin**: PL/pgSQL `sched_assign_staff_round_robin()` function
- **Pool strategies**: round_robin/least_busy/priority/random/skill-based
- **Default availability**: Create Mon-Fri 9-5 on staff creation
- **Conflict detection**: GiST exclusion constraint

#### Proceso con AI Agents (HYBRID)
1. **Staff scheduling optimization**: **Staff Agent** analiza:
   - Horarios pico vs. valle por día/semana
   - Productividad por staff (revenue/hr, servicios/hr)
   - Preferencias de staff (horarios, descansos)
   - Rotación óptima para evitar burnout
2. **Genera schedule óptimo** semanalmente:
   - Balancea carga entre staff
   - Maximiza revenue por slot disponible
   - Respeta preferencias y restricciones
3. **Dynamic adjustments**: Agent detecta desviaciones en tiempo real:
   - Staff llama enfermo → notifica, busca reemplazo, replanifica
   - Booking overflow → sugiere extender horario o añadir staff on-call
4. **Performance insights**: Agent calcula KPIs por staff:
   - Servicios por hora
   - Revenue generado
   - Tasa de upsell
   - Customer satisfaction score

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Staff Agent** | Optimiza scheduling y productividad | **Total** (recomendación) |
| **Booking Agent** | Ajusta bookings según cambios de staff | **Total** |

#### Human-in-the-Loop Puntos
- Staff schedule final → manager aprueba
- Staff llama enfermo → manager confirma reemplazo
- Decisiones de contratación basadas en insights → manager decide
- Conflictos staff-client (queja/compatibilidad) → manager resuelve

---

### 2.15 Multi-Channel Communication

#### Estado Actual
- **Messaging Service**: 2,478 lines, 25+ endpoints
- **Strategy Pattern**: `WhatsAppStrategy`, `InstagramStrategy`, `MessengerStrategy`, `TelegramStrategy`, `WebStrategy`
- **AI Booking FSM**: 7-state state machine (`collecting_service` → `collecting_datetime` → ... → `confirmed`/`abandoned`)
- **Fallback rules**: 6 condiciones × 6 acciones
- **Usage limit enforcement**: Cache-check antes de enviar
- **Metrics**: Daily aggregated performance

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Unified inbox**: Agent unifica todas las conversaciones de todos los canales
2. **Routing inteligente**: Agent determina:
   - Es consulta de booking → **Booking Agent**
   - Es consulta de servicio → **Knowledge Agent** (FAQs, precios, disponibilidad)
   - Es queja → escala a staff (HITL)
   - Es consulta post-servicio → **Follow-up Agent**
3. **Context preservation**: Agent mantiene contexto cross-channel (cliente habla por WhatsApp, sigue por Instagram)
4. **Idioma**: Agent detecta y responde en el idioma del cliente (multi-lenguaje nativo)
5. **Tone adaptation**: Agent adapta tono según canal (formal en Email, casual en WhatsApp)

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Coordinator Agent** | Enruta mensajes al agente correcto | **Total** |
| **Booking Agent** | Gestiona reservas vía chat | **Total** |
| **Knowledge Agent** | Responde preguntas frecuentes | **Total** |
| **Support Agent** | Maneja quejas y escala a staff | **HITL** |

#### Human-in-the-Loop Puntos
- Quejas/complaints → staff maneja
- Consultas muy complejas o sensibles → staff maneja
- Configuración de respuestas y tone-of-voice → staff define

---

### 2.16 Business Intelligence & Analytics

#### Estado Actual
- **Usage Service**: 1,632 lines, 15 endpoints
- **DB Schema**: `analytics_events` (particionado por mes), `daily_metrics`, `ai_booking_analytics`, `audit_logs`, `health_snapshots`, `feature_usage`
- **Event categories**: booking/payment/engagement/ai/system/social/auth/subscription/notification/integration

#### Proceso con AI Agents (FULL AUTOMATION)
1. **Real-time dashboard**: Agent genera insights continuos:
   - Revenue tracking (diario, semanal, mensual, YoY)
   - Booking trends (servicios más populares, staff más ocupado)
   - Customer health (churn risk, LTV, segmentación)
   - AI Agent performance (conversiones, escalations, accuracy)
2. **Predictive analytics**: Agent predice:
   - Demanda futura por servicio/horario/temporada
   - Clientes en riesgo de churn (con 30+ días de anticipación)
   - Revenue forecast para próximos 30/60/90 días
   - Optimal pricing (dynamic pricing suggestions)
3. **Anomaly detection**: Agent alerta sobre:
   - Caídas repentinas en bookings
   - Picos de cancelaciones
   - Patrones de fraude
   - Staff con rendimiento decreciente
4. **Recommendations engine**: Agent sugiere acciones:
   - "Abre 2 horas más los viernes — hay demanda no atendida"
   - "Ofrece [servicio X] como upgrade — 40% de clientes comprarían"
   - "Tu mejor cliente está en riesgo — ofrece descuento fidelidad"

#### AI Agents Involucrados
| Agent | Rol | Automatización |
|-------|-----|---------------|
| **Analytics Agent** | Procesa datos y genera insights | **Total** |
| **Report Agent** | Genera reportes periódicos automáticos | **Total** |
| **Predictive Agent** | Modelos predictivos de demanda/churn | **Total** |

#### Human-in-the-Loop Puntos
- Decisiones estratégicas basadas en recomendaciones → dueño/manager decide
- Cambios de pricing dinámico → manager aprueba

---

## 3. Definición del SaaS

### 3.1 Propósito Central

Clockee es una **plataforma integral de gestión de negocios de servicios con Revenue AI Agents**. Reemplaza múltiples herramientas (sistema de booking, CRM, marketing, contabilidad, comunicación) con una sola plataforma que **automatiza el ciclo completo de revenue**: desde captar leads → reservar → cobrar → retener → reactivar.

### 3.2 Propuesta de Valor Única

| Problema | Solución Clockee |
|----------|------------------|
| Múltiples herramientas inconexas | Una plataforma todo-en-uno |
| No-shows y cancelaciones | AI predictivo + recordatorios inteligentes + penalidades automáticas |
| Clientes inactivos sin seguimiento | AI reactivation campaigns automatizadas |
| Staff subutilizado | AI scheduling optimization |
| Upsells perdidos | AI recomienda upsells personalizados en momento óptimo |
| Procesos manuales repetitivos | AI agents automatizan booking, reminders, follow-ups, cobros |
| Sin visibilidad de métricas | BI dashboard con insights predictivos |

### 3.3 Segmento Objetivo

| Tipo de Negocio | Verticales | Tamaño |
|----------------|------------|--------|
| **Beauty & Wellness** | Salones, barberías, spas, centros de estética, uñas, pestañas | SMB (1-50 empleados) |
| **Health & Fitness** | Clínicas, consultorios, fisioterapia, gimnasios, yoga, pilates | SMB (1-30 empleados) |
| **Professional Services** | Tatuajes, piercings, consultorías, coaching, tutoring | Freelance a SMB |
| **Recreation & Events** | Hoteles, restaurantes con spa, clubs | SMB a Mid-Market |

### 3.4 Modelo de Negocio

| Plan | Precio (estimado) | Incluye |
|------|-------------------|---------|
| **Starter** | $29/mes | 1 ubicación, 3 staff, booking + reminders básicos |
| **Growth** | $79/mes | 3 ubicaciones, 10 staff, AI agents básicos (booking, reminders) |
| **Pro** | $199/mes | Ilimitado, todos los AI agents, analytics, priority support |
| **Enterprise** | Custom | White-label, API dedicada, on-premise option, SLA |

*Revenue adicional:* 2% por transacción procesada (Stripe Connect fee)

### 3.5 Diferenciación Competitiva

| Competidor | Fortaleza | Debilidad | Clockee Advantage |
|-----------|-----------|-----------|-------------------|
| **MindBody** | Ecosistema grande | UI obsoleta, caro, contracts largos | Moderno, AI-first, más barato |
| **Vagaro** | Buen booking, marketing | Sin AI agents, sin automatización inteligente | Revenue AI Agents, upsell automático |
| **Boulevard** | Premium UX, POS fuerte | Caro ($299+), solo EEUU, sin AI | Más accesible, AI agents, multi-país |
| **Mangomint** | AI scheduling, UX limpio | Sin omnicanal, sin BI predictivo | Omnicanal + BI predictivo integrado |
| **Fresha** | Free POS, marketplace | Monetización limitada, sin AI agents | AI agents como upsell, mejor monetización |
| **Gong/Lindy/Relevance AI** | AI agents potentes | No entienden industria de servicios | AI agents + Core OPS nativo |

**Ventaja sostenible**: Nadie en el mercado combina **Core Operations** + **Revenue AI Agents** + **Multi-nicho configurable por prompting**. Los competidores o tienen el booking (MindBody/Vagaro) o tienen AI agents (Gong/Lindy), pero no ambos integrados.

---

## 4. Diseño de la Nueva Implementación

### 4.0 Principio Arquitectónico Fundamental: Shared-First

**Todo componente reusable debe vivir en `server/shared/`.** No se duplica lógica entre servicios. Esto aplica a:

| Componente | Ubicación | Ejemplos |
|-----------|-----------|---------|
| **Agent Framework** | `server/shared/agent.go` | `NewDynamicAgent()`, `IAgentClient`, tool interfaces |
| **LLM Client** | `server/shared/llm.go` | `NewLLMClient()`, `GenerateWithRAG()`, vector store |
| **Agent Tools** | `server/shared/agent_tools/` | `checkAvailability`, `createAppointment`, `sendMessage` |
| **Agent Memory** | `server/shared/memory/` | Session context, conversation history |
| **Agent Fallback** | `server/shared/fallback/` | HITL escalation, confidence threshold logic |
| **Agent Templates** | `server/shared/prompts/` | System prompts por tipo de agente |
| **Event Types** | `server/shared/events/` | Ya existe — expandir con nuevos eventos de agentes |
| **Shared DTOs** | `server/shared/dto/` | Ya existe (294 files) — añadir DTOs de agentes aquí |
| **Shared Entities** | `server/shared/entities/` | Ya existe (48 files) — entidades compartidas entre servicios |
| **Pricing Engine** | `server/shared/pricing/` | Cálculos de precios, descuentos, promociones |
| **HITL Manager** | `server/shared/hitl/` | Escalamiento de agent a humano, cola de atención |
| **AB Testing** | `server/shared/abtesting/` | Framework de A/B testing para configs de agentes |
| **Rate Limiter** | `server/shared/ratelimit/` | Ya existe por servicio — centralizar si es idéntico |

**Regla**: Si dos o más servicios necesitan la misma lógica, esa lógica va en `shared/`. Si solo un servicio la necesita, va en ese servicio. Los AI agents son transversales a todos los servicios — sus tools, memoria y lógica de fallback deben estar en `shared/`.

### 4.1 Arquitectura General

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React 19)                       │
│  Dashboard │ Settings │ AI Agent Console │ Analytics │ Portal    │
└────────────────────────┬────────────────────────────────────────┘
                         │ API (Encore.go auto-generated client)
┌────────────────────────┴────────────────────────────────────────┐
│                    API GATEWAY (Encore.go)                        │
│  Auth Middleware │ CSRF │ Rate Limit │ Request Validation        │
└────┬──────┬──────┬──────┬──────┬──────┬──────┬──────┬───────────┘
     │      │      │      │      │      │      │      │
┌────┴─┐ ┌─┴────┐ ┌┴─────┐ ┌┴─────┐ ┌┴─────┐ ┌┴────┐ ┌┴────┐ ┌───┴────┐
│Auth  │ │Org   │ │Sched │ │Cust  │ │Pay   │ │Sub  │ │Notif│ │Agents  │
│Svc   │ │Svc   │ │Svc   │ │Svc   │ │Svc   │ │Svc  │ │Svc  │ │Svc     │
└──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └─────┘ └─────┘ └────────┘
                                                     │
                                            ┌────────┴────────┐
                                            │  AI AGENT LAYER │
                                            │  (Google ADK)   │
                                            │                 │
                                            │ ┌─────────────┐ │
                                            │ │ Coordinator  │ │
                                            │ │ Agent        │ │
                                            │ └──────┬──────┘ │
                                            │ ┌──────┴──────┐ │
                                            │ │ Booking     │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Payment     │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Reminder    │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Recovery    │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Upsell      │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Reactivation│ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            │ ┌─────────────┐ │
                                            │ │ Analytics   │ │
                                            │ │ Agent       │ │
                                            │ └─────────────┘ │
                                            └──────────────────┘
```

### 4.2 Nuevos Componentes a Implementar

#### 4.2.1 Agent Service (Expandir)

**Estado**: Existe (2,327 líneas) con 7 agentes definidos.  
**Mejora**: Expandir a full Revenue AI Agents system.

**Nuevos endpoints necesarios**:
```
POST /agents/:agentId/train             # Fine-tune agent con datos históricos
POST /agents/:agentId/simulate          # Simular conversación para testing
GET  /agents/:agentId/analytics        # Performance analytics del agent
POST /agents/:agentId/human-handoff    # Transferir conversación a humano
GET  /agents/:agentId/conversations/:id/transcript  # Transcript completo
POST /agents/:agentId/invocations      # Invocación manual del agent
GET  /agents/:agentId/decisions        # Log de decisiones del agent
```

**Nuevos AI Agents** (a implementar):

| Agent | Prioridad | Dependencias | Estado |
|-------|-----------|-------------|--------|
| **Booking Agent** | P0 | scheduling, customers, notifications | Existe parcialmente |
| **Payment Agent** | P0 | payments, subscriptions | Nuevo |
| **Reminder Agent** | P0 | notifications, scheduling | Nuevo |
| **Recovery Agent** | P1 | payments, scheduling, notifications | Nuevo |
| **Upsell Agent** | P1 | customers, scheduling, payments | Nuevo |
| **Waitlist Agent** | P1 | scheduling | Nuevo |
| **Reactivation Agent** | P2 | customers, messaging, notifications | Nuevo |
| **Review Agent** | P2 | scheduling, customers | Nuevo |
| **Membership Agent** | P2 | subscriptions, customers | Nuevo |
| **Staff Agent** | P2 | scheduling | Nuevo |
| **Analytics Agent** | P2 | usage, todos los servicios | Existe parcialmente |
| **Referral Agent** | P3 | customers | Nuevo |
| **Knowledge Agent** | P0 | agents service | Existe (questionsAgent) |
| **Coordinator Agent** | P0 | todos los agents | Existe parcialmente |

#### 4.2.2 Tablas Nuevas

**Agent Service - Nuevas tablas:**
```sql
-- agent_decisions: Log inmutable de todas las decisiones del agent
CREATE TABLE agent_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID NOT NULL REFERENCES agents(id),
    conversation_id UUID,
    decision_type VARCHAR(50) NOT NULL, -- booking/upsell/recovery/etc
    input_data JSONB NOT NULL,
    output_data JSONB NOT NULL,
    confidence DECIMAL(3,2) NOT NULL,
    was_escalated BOOLEAN DEFAULT FALSE,
    human_feedback VARCHAR(20), -- approved/rejected/ignored
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (created_at);

-- agent_ab_tests: A/B testing de configuraciones de agent
CREATE TABLE agent_ab_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID NOT NULL REFERENCES agents(id),
    name VARCHAR(100) NOT NULL,
    variant_a JSONB NOT NULL, -- config A
    variant_b JSONB NOT NULL, -- config B
    status VARCHAR(20) DEFAULT 'running', -- running/completed/failed
    winner VARCHAR(10),
    metrics JSONB, -- resultados
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ
);

-- agent_business_rules_override: Override de reglas por negocio
CREATE TABLE agent_business_rules_override (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    agent_type VARCHAR(50) NOT NULL,
    rule_key VARCHAR(100) NOT NULL,
    rule_value JSONB NOT NULL,
    priority INT DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- customer_ai_insights: Insights generados por AI agents por cliente
CREATE TABLE customer_ai_insights (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id),
    insight_type VARCHAR(50) NOT NULL, -- churn_risk/upsell_opportunity/lifetime_value
    score DECIMAL(5,2),
    data JSONB,
    generated_by VARCHAR(50) NOT NULL,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Scheduling Service - Tablas nuevas:**
```sql
-- dynamic_pricing_rules: Reglas para precios dinámicos
CREATE TABLE dynamic_pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    service_id UUID REFERENCES services(id),
    rule_type VARCHAR(30) NOT NULL, -- demand_based/time_based/last_minute
    conditions JSONB NOT NULL,
    price_modifier DECIMAL(5,2) NOT NULL, -- % increase/decrease
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- no_show_prediction: Predicciones de no-show por appointment
CREATE TABLE no_show_prediction (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL REFERENCES appointments(id),
    probability DECIMAL(3,2) NOT NULL,
    risk_factors JSONB, -- factores que contribuyen
    recommended_action VARCHAR(50), -- deposit_required/extra_reminder/none
    model_version VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Messaging Service - Tablas nuevas:**
```sql
-- ai_conversation_analytics: Análisis de sentimiento y efectividad
CREATE TABLE ai_conversation_analytics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    sentiment DECIMAL(3,2), -- -1.0 a 1.0
    intent_confidence DECIMAL(3,2),
    booking_conversion BOOLEAN,
    response_time_seconds INT,
    staff_escalation BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 4.3 Flujo de Eventos del Sistema

```
booking_page → AppointmentBooked ─┬→ NotificationAgent → reminders
                                   ├→ PaymentAgent → process deposit
                                   ├→ WaitlistAgent → update waitlist
                                   └→ AnalyticsAgent → track event
                                       
AppointmentConfirmed ──┬→ BookingAgent → send confirmation
                       ├→ UpsellAgent → check upsell opportunity
                       └→ NotificationAgent → schedule reminders

AppointmentCompleted ──┬→ FollowUpAgent → post-service sequence
                       ├→ ReviewAgent → request review
                       ├→ MembershipAgent → update usage
                       └→ ReferralAgent → ask for referral

AppointmentCancelled ──┬→ RecoveryAgent → offer reschedule
                       ├→ WaitlistAgent → notify waitlist
                       ├→ PaymentAgent → process refund if eligible
                       └→ AnalyticsAgent → track cancellation reason

NoShow ────────────────┬→ RecoveryAgent → charge penalty + offer reschedule
                       ├→ StaffAgent → free staff schedule
                       └→ AnalyticsAgent → update risk factors

WaitlistSlotAvailable ──┬→ WaitlistAgent → notify best candidate
                        └→ BookingAgent → create booking if confirmed
```

### 4.4 Plan de Implementación por Fases

| Fase | Duración | Componentes | Dependencias Críticas |
|------|----------|-------------|----------------------|
| **Fase 1: Foundation** | Sem 1-2 | Expandir Agent Service, Knowledge Agent, Coordinator Agent, A/B testing framework | Agentes existentes |
| **Fase 2: Core Automation** | Sem 3-4 | Booking Agent completo, Payment Agent, Reminder Agent | Fase 1 |
| **Fase 3: Recovery & Retention** | Sem 5-6 | Recovery Agent, Waitlist Agent, Upsell Agent | Fase 2 |
| **Fase 4: Growth** | Sem 7-8 | Reactivation Agent, Review Agent, Membership Agent, Referral Agent | Fase 3 |
| **Fase 5: Intelligence** | Sem 9-10 | Analytics Agent, Staff Agent, BI dashboard, Predictive models | Fases 1-4 |
| **Fase 6: Polish & Scale** | Sem 11-12 | Frontend AI Console, Multi-language, Performance, Docs | Fases 1-5 |

---

## 5. Arquitectura de Revenue AI Agents

### 5.1 Patrón de Diseño

Cada AI Agent sigue el patrón:

```
Input (Mensaje/Evento)
    │
    ▼
┌─────────────────┐
│  Coordinator    │  ← Determina qué agente debe manejar
│  Agent          │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Specialized    │  ← Agente específico (Booking, Payment, etc.)
│  Agent          │
│                 │
│  ┌───────────┐  │
│  │ Tools     │  │  ← API calls, DB queries, external services
│  └───────────┘  │
│                 │
│  ┌───────────┐  │
│  │ Memory    │  │  ← Session context + historical data
│  └───────────┘  │
│                 │
│  ┌───────────┐  │
│  │ Fallback  │  │  ← Confidence < threshold → escalate
│  └───────────┘  │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
Output    Escalate
(Acción)  (HITL → Staff Dashboard)
```

### 5.2 Tool Registry

Cada agente tiene acceso a un conjunto de tools:

| Tool | Descripción | Agentes que la usan |
|------|-------------|-------------------|
| `checkAvailability` | Busca slots disponibles | Booking, Waitlist |
| `createAppointment` | Crea booking | Booking, Coordinator |
| `updateAppointmentStatus` | Cambia estado (confirm/cancel/no-show) | Recovery, Booking |
| `processPayment` | Cobra depósito/completo | Payment |
| `processRefund` | Procesa reembolso | Payment, Recovery |
| `sendMessage` | Envía mensaje multicanal | Todos |
| `scheduleNotification` | Programa recordatorio | Reminder |
| `getCustomerHistory` | Historial del cliente | Upsell, Reactivation, Recovery |
| `getBusinessKnowledge` | FAQs, precios, políticas | Knowledge, Booking |
| `calculatePricing` | Calcula precio con descuentos | Payment, Booking |
| `generateReport` | Genera reporte analítico | Analytics |
| `updateCustomerSegment` | Actualiza segmento del cliente | Analytics |
| `getStaffAvailability` | Disponibilidad de staff | Staff, Booking |
| `assignStaff` | Asigna staff a appointment | Staff, Booking |
| `getWaitlistPosition` | Posición en waitlist | Waitlist |
| `getPromoCodeValidation` | Valida código promocional | Payment, Booking |
| `escalateToHuman` | Transfiere a staff | Coordinator, Support |

### 5.3 Sistema de Fallback y HITL

```
Agent recibe request
    │
    ▼
Agent procesa con herramientas disponibles
    │
    ├── Confidence ≥ 0.85 → Ejecuta automáticamente
    │
    ├── Confidence 0.60-0.84 → Ejecuta + notifica a staff (monitor mode)
    │
    └── Confidence < 0.60 →
            │
            ▼
      ¿Es crítico? (pago, queja, VIP)
            │               │
           YES              NO
            │               │
            ▼               ▼
    Escalar a staff    Pedir clarificación
    (HITL)             al cliente (reintentar)
                              │
                         ▼ sigue ▼
```

### 5.4 Configuración Multi-Nicho por Prompting

Cada negocio configura sus AI agents mediante **prompts específicos de su nicho**, sin cambiar código:

```go
// Ejemplo: Configuración para un salón de belleza
agentConfig := AgentConfig{
    Name: "Booking Agent",
    Instruction: `
        Eres el agente de reservas de [Salón Glamour].
        - Ofreces: Corte de cabello, coloración, manicure, pedicure, tratamientos capilares
        - Horario: Lun-Sáb 9:00-20:00, Dom cerrado
        - Política de cancelación: 24h de anticipación
        - Depósitos: 30% para servicios mayores a $100
        - Staff: María (cortes), Carlos (coloración), Ana (manicure/pedicure)
        - Tono: Profesional pero cálido, en español
        - Locación: Calle 123, Ciudad
    `,
    Model: "gemini-2.5-flash",
    Temperature: 0.2,
    Tools: []string{"checkAvailability", "createAppointment", ...},
}
```

Este mismo booking agent funciona para una clínica dental, un spa, o un gimnasio — solo cambia el **instruction prompt**.

### 5.5 Multi-LLM Strategy

| Modelo | Uso | Costo | Velocidad |
|--------|-----|-------|-----------|
| **Gemini 2.5 Flash** | Booking simple, reminders, FAQ | Bajo | Rápido |
| **Gemini 2.5 Pro** | Coordinación, análisis complejo, HITL | Medio | Medio |
| **GPT-5 Mini** | Segunda opinión en decisiones críticas | Alto | Lento |
| **Fine-tuned model** | Predicción de no-show, churn prediction | — | Rápido |

### 5.6 Métricas de Revenue AI Agents

Cada agente expone métricas en tiempo real:

| Métrica | Booking | Payment | Reminder | Recovery | Upsell | Reactivation |
|---------|---------|---------|----------|----------|--------|-------------|
| Requests/día | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Auto-resolve rate | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| HITL rate | ✓ | ✓ | — | ✓ | ✓ | ✓ |
| Confidence avg | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Revenue impact | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Response time | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Customer sat. | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

---

> **Próximos pasos inmediatos**: 
> 1. Implementar **Knowledge Agent** y **Booking Agent** completos (Fase 1)
> 2. Crear sistema de A/B testing para configuraciones de agent
> 3. Conectar agentes con los eventos pub/sub existentes
> 4. Implementar frontend de AI Agent Console en React
> 5. Migrar stub hooks del frontend a llamadas reales a la API
