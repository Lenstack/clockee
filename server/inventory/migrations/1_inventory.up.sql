-- ============================================================================
-- MICROSERVICE: inventory
-- Version:      001
-- Description:  Inventory domain — items, lots (batch/expiry traceability),
--               stock levels, stock movements, purchase orders. Follows the
--               inventory design §6.16 and SDD design decisions:
--                 - stock_levels PK (organization_id, location_id, item_id)
--                 - lots.expires_at nullable (app-enforced required when
--                   items.requires_expiry=true)
--                 - never-negative stock: CHECK quantity_on_hand >= 0
--                   (DB backstop over row-lock + app-level guard)
--                 - idempotency: UNIQUE (organization_id, idempotency_key)
--                 - movements reference index (organization_id,
--                   reference_type, reference_id)
--                 - partial index idx_lots_expiry over active lots only
-- PostgreSQL:   14+
-- Dependencies: organizations service (organization_id referenced)
-- ============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE item_category AS ENUM ('consumable','instrument','medication','biosafety');

CREATE TYPE lot_status AS ENUM ('active','expired','recalled','depleted');

CREATE TYPE movement_type AS ENUM ('receipt','consumption','adjustment','transfer','discard');

CREATE TYPE purchase_order_status AS ENUM ('draft','approved','ordered','received','cancelled');

-- ============================================================================
-- ITEMS
-- ============================================================================

CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category item_category NOT NULL,
  reorder_point NUMERIC(12,2) NOT NULL DEFAULT 0,
  requires_lot BOOLEAN NOT NULL DEFAULT false,
  requires_expiry BOOLEAN NOT NULL DEFAULT false,
  storage_conditions TEXT,
  invima_record TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (organization_id, sku)
);

CREATE INDEX idx_items_org ON items (organization_id) WHERE deleted_at IS NULL;

-- ============================================================================
-- LOTS
-- ============================================================================

CREATE TABLE lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  item_id UUID NOT NULL REFERENCES items(id),
  lot_number TEXT NOT NULL,
  expires_at DATE,
  status lot_status NOT NULL DEFAULT 'active',
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, item_id, lot_number)
);

CREATE INDEX idx_lots_expiry ON lots (organization_id, expires_at) WHERE status = 'active';

-- ============================================================================
-- STOCK LEVELS
-- ============================================================================

CREATE TABLE stock_levels (
  organization_id UUID NOT NULL,
  location_id UUID NOT NULL,
  item_id UUID NOT NULL REFERENCES items(id),
  quantity_on_hand NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, location_id, item_id)
);

-- ============================================================================
-- STOCK MOVEMENTS
-- ============================================================================

CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  location_id UUID NOT NULL,
  item_id UUID NOT NULL REFERENCES items(id),
  lot_id UUID REFERENCES lots(id),
  movement_type movement_type NOT NULL,
  quantity NUMERIC(12,2) NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  idempotency_key TEXT NOT NULL,
  performed_by UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, idempotency_key)
);

CREATE INDEX idx_movements_item ON stock_movements (organization_id, item_id, occurred_at DESC);
CREATE INDEX idx_movements_reference ON stock_movements (organization_id, reference_type, reference_id);

-- ============================================================================
-- PURCHASE ORDERS
-- ============================================================================

CREATE TABLE purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  supplier_id UUID,
  status purchase_order_status NOT NULL DEFAULT 'draft',
  total_cents BIGINT NOT NULL DEFAULT 0,
  created_by UUID,
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL,
  purchase_order_id UUID NOT NULL REFERENCES purchase_orders(id),
  item_id UUID NOT NULL REFERENCES items(id),
  quantity NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
  quantity_received NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quantity_received >= 0 AND quantity_received <= quantity),
  unit_cost_cents BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_po_items_po ON purchase_order_items (organization_id, purchase_order_id);
