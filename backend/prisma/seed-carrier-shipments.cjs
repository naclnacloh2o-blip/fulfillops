// Called inside the catalog seed transaction. Existing orders are never changed.
async function seedHandedOverShipments(client) {
  const examples = [
    { code: "demo-carrier-001", tracking: "DEMO-SEED-GHN-001", carrier: "GHN", quantity: 3 },
    { code: "demo-carrier-002", tracking: "DEMO-SEED-GHTK-002", carrier: "GHTK", quantity: 2 },
  ];
  let inserted = 0;
  for (const example of examples) {
    const existing = await client.query("SELECT 1 FROM orders WHERE order_code = $1", [example.code]);
    if (existing.rowCount) continue;

    const prerequisites = await client.query(`
      SELECT p.id AS product_id, p.product_code, p.name, p.unit,
             p.current_unit_price_vnd, p.unit_weight_kg,
             w.id AS warehouse_id, i.id AS inventory_id, i.quantity, i.reserved_quantity,
             c.id AS carrier_id,
             (SELECT id FROM users WHERE active AND role = 'COORDINATOR'
              AND username IN ('dieuphoi', 'coordinator01')
              ORDER BY username = 'dieuphoi' DESC LIMIT 1) AS coordinator_id,
             (SELECT id FROM users WHERE active AND role = 'WAREHOUSE_STAFF'
              AND username IN ('warehouse01', 'warehouse02')
              AND (warehouse_id = w.id OR warehouse_id IS NULL)
              ORDER BY warehouse_id NULLS LAST, username LIMIT 1) AS staff_id
      FROM products p JOIN inventories i ON i.product_id = p.id
      JOIN warehouses w ON w.id = i.warehouse_id
      JOIN carriers c ON c.code = $1 AND c.active
      WHERE p.product_code = 'sp-uc16' AND p.active
        AND w.warehouse_code = 'kho-hn-01' AND w.active
        AND i.quantity - i.reserved_quantity >= $2
      FOR UPDATE OF i
    `, [example.carrier, example.quantity]);
    const row = prerequisites.rows[0];
    if (!row?.coordinator_id || !row.staff_id) {
      console.warn(`Skipped ${example.code}: missing active demo users, carrier or available stock.`);
      continue;
    }
    const order = (await client.query(`
      INSERT INTO orders (id, order_code, recipient_name, recipient_phone, delivery_address,
        status, source, item_type_count, order_total_vnd, created_by, updated_by,
        confirmed_by, confirmed_at, version, updated_at)
      VALUES (gen_random_uuid(), $1, 'Khách demo bàn giao', '0900000002', 'Hà Nội', 'CONFIRMED',
        'MANUAL', 1, $2::numeric * $3::integer, $4, $4, $4, NOW(), 2, NOW()) RETURNING id
    `, [example.code, row.current_unit_price_vnd, example.quantity, row.coordinator_id])).rows[0];
    const item = (await client.query(`
      INSERT INTO order_items (id, order_id, product_id, quantity, product_code_snapshot,
        product_name_snapshot, unit_snapshot, unit_price_vnd_snapshot, unit_weight_kg_snapshot)
      VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,$8) RETURNING id
    `, [order.id, row.product_id, example.quantity, row.product_code, row.name,
      row.unit, row.current_unit_price_vnd, row.unit_weight_kg])).rows[0];
    const allocation = (await client.query(`
      INSERT INTO allocations (order_id, warehouse_id, status, approved_by, issued_at, updated_at)
      VALUES ($1,$2,'ISSUED',$3,NOW(),NOW()) RETURNING id
    `, [order.id, row.warehouse_id, row.coordinator_id])).rows[0];
    const allocationItem = (await client.query(`
      INSERT INTO allocation_items (allocation_id, order_item_id, quantity)
      VALUES ($1,$2,$3) RETURNING id
    `, [allocation.id, item.id, example.quantity])).rows[0];
    await client.query(`
      INSERT INTO warehouse_tasks (allocation_id, status, assignee_id, assigned_at,
        started_at, ready_at, issued_at, updated_at, version)
      VALUES ($1,'ISSUED',$2,NOW(),NOW(),NOW(),NOW(),NOW(),5)
    `, [allocation.id, row.staff_id]);

    // Record the reservation and deduction against the locked inventory balance.
    const after = row.quantity - example.quantity;
    const reserved = row.reserved_quantity + example.quantity;
    await client.query(`
      UPDATE inventories SET quantity = $2, version = version + 1,
        updated_by = $3, updated_at = NOW() WHERE id = $1
    `, [row.inventory_id, after, row.coordinator_id]);
    await client.query(`
      INSERT INTO inventory_movements (id, warehouse_id, product_id, movement_type,
        before_on_hand, delta_on_hand, after_on_hand, before_reserved, delta_reserved,
        after_reserved, reference_type, reference_id, reason, actor_id, created_at)
      VALUES (gen_random_uuid(),$1,$2,'RESERVE',$3,0,$3,$4,$5,$6,'ALLOCATION',$7,'Giữ hàng demo',$8,clock_timestamp()),
        (gen_random_uuid(),$1,$2,'DEDUCT',$3,-$5::integer,$9,$6,-$5::integer,$4,'ALLOCATION',$7,'Bàn giao đủ hàng cho đối tác vận chuyển',$8,clock_timestamp())
    `, [row.warehouse_id, row.product_id, row.quantity, row.reserved_quantity,
      example.quantity, reserved, allocation.id, row.coordinator_id, after]);
    const shipment = (await client.query(`
      INSERT INTO carrier_shipments (tracking_code, allocation_id, carrier_id, status,
        handover_due_at, handed_over_at, version, updated_at)
      VALUES ($1,$2,$3,'HANDED_OVER',NOW(),NOW(),2,NOW()) RETURNING id
    `, [example.tracking, allocation.id, row.carrier_id])).rows[0];
    await client.query(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_state, reason)
      VALUES (gen_random_uuid(),$1,'ORDER_CREATED','ORDER',$2,
        jsonb_build_object('order_code',$3::text,'status','DRAFT'),'Dữ liệu demo'),
        (gen_random_uuid(),$1,'ORDER_CONFIRMED','ORDER',$2,
        jsonb_build_object('status','CONFIRMED','allocation_id',$4::text),'Giữ hàng demo'),
        (gen_random_uuid(),$1,'CARRIER_SHIPMENT_CREATED','CARRIER_SHIPMENT',$5,
        jsonb_build_object('status','DRAFT','tracking_code',$6::text),'Lập vận đơn demo')
    `, [row.coordinator_id, order.id, example.code, allocation.id, shipment.id, example.tracking]);
    await client.query(`
      INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, after_state, reason)
      VALUES (gen_random_uuid(),$1,'CARRIER_SHIPMENT_HANDED_OVER','CARRIER_SHIPMENT',$2,
        jsonb_build_object('status','HANDED_OVER','tracking_code',$3::text,
          'evidence','Biên bản bàn giao demo','accepted_lines',
          jsonb_build_array(jsonb_build_object('allocation_item_id',$4::text,'actual_quantity',$5::int))),
        'Kiểm đếm khớp số lượng phân bổ')
    `, [row.coordinator_id, shipment.id, example.tracking, allocationItem.id, example.quantity]);
    inserted++;
  }
  return inserted;
}

module.exports = { seedHandedOverShipments };
