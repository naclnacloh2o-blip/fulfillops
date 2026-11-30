BEGIN;

CREATE TYPE allocation_status AS ENUM ('HELD', 'ISSUED', 'CANCELLED');
CREATE TYPE warehouse_task_status AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'READY', 'BLOCKED', 'ISSUED', 'CANCELLED');

CREATE TABLE allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  generation INTEGER NOT NULL DEFAULT 1 CHECK (generation > 0),
  status allocation_status NOT NULL DEFAULT 'HELD',
  approved_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  approved_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  issued_at TIMESTAMPTZ(3),
  cancelled_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT allocations_order_generation_warehouse_key UNIQUE (order_id, generation, warehouse_id)
);

CREATE TABLE allocation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  order_item_id UUID NOT NULL REFERENCES order_items(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT allocation_items_allocation_order_item_key UNIQUE (allocation_id, order_item_id)
);

CREATE TABLE warehouse_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id UUID NOT NULL UNIQUE REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  status warehouse_task_status NOT NULL DEFAULT 'PENDING',
  assignee_id UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  reason VARCHAR(500),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  assigned_at TIMESTAMPTZ(3),
  started_at TIMESTAMPTZ(3),
  ready_at TIMESTAMPTZ(3),
  issued_at TIMESTAMPTZ(3),
  cancelled_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX allocations_order_status_idx ON allocations(order_id, status);
CREATE INDEX allocations_warehouse_status_idx ON allocations(warehouse_id, status);
CREATE INDEX allocation_items_order_item_idx ON allocation_items(order_item_id);
CREATE INDEX warehouse_tasks_assignee_status_idx ON warehouse_tasks(assignee_id, status);
CREATE INDEX warehouse_tasks_status_created_idx ON warehouse_tasks(status, created_at);

COMMIT;
