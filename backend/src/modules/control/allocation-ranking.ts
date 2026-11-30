interface OrderLine {
  id: string;
  productId: string;
  quantity: number;
}

interface WarehouseStock {
  id: string;
  code: string;
  workload: number;
  available: ReadonlyMap<string, number>;
}

interface PlanLine {
  order_item_id: string;
  warehouse_id: string;
  quantity: number;
}

export function rankAllocationPlans(
  orderLines: readonly OrderLine[],
  warehouses: readonly WarehouseStock[],
  current: ReadonlyMap<string, number>,
) {
  const ranked = new Map<
    string,
    {
      lines: PlanLine[];
      signature: string;
      components: {
        warehouse_count: number;
        changed_allocation_line_count: number;
        minimum_availability_slack_bps: number;
        open_task_count_at_candidate_warehouses: number;
      };
    }
  >();
  if (orderLines.length === 0) return [];

  const orderedWarehouses = [...warehouses].sort(
    (a, b) => a.code.localeCompare(b.code) || a.id.localeCompare(b.id),
  );
  const orderedLines = [...orderLines].sort((a, b) => a.id.localeCompare(b.id));
  for (const priority of orderedWarehouses) {
    const choices = [
      priority,
      ...orderedWarehouses.filter((warehouse) => warehouse.id !== priority.id),
    ];
    const plan: PlanLine[] = [];
    const used = new Map<string, WarehouseStock>();
    let minimumSlack = 10_000;
    let missing = false;
    for (const item of orderedLines) {
      let remaining = item.quantity;
      for (const warehouse of choices) {
        const available = warehouse.available.get(item.productId) ?? 0;
        const assigned = Math.min(available, remaining);
        if (assigned <= 0) continue;
        plan.push({
          order_item_id: item.id,
          warehouse_id: warehouse.id,
          quantity: assigned,
        });
        remaining -= assigned;
        used.set(warehouse.id, warehouse);
        minimumSlack = Math.min(
          minimumSlack,
          Math.floor(((available - assigned) * 10_000) / available),
        );
        if (remaining === 0) break;
      }
      if (remaining > 0) {
        missing = true;
        break;
      }
    }
    if (missing) continue;

    const next = new Map(
      plan.map((line) => [
        `${line.order_item_id}:${line.warehouse_id}`,
        line.quantity,
      ]),
    );
    const changed = [...new Set([...current.keys(), ...next.keys()])].filter(
      (key) => current.get(key) !== next.get(key),
    ).length;
    if (changed === 0) continue;

    const signature = plan
      .map(
        (line) =>
          `${used.get(line.warehouse_id)!.code}:${line.order_item_id}:${line.quantity}`,
      )
      .sort()
      .join("|");
    ranked.set(signature, {
      lines: plan,
      signature,
      components: {
        warehouse_count: used.size,
        changed_allocation_line_count: changed,
        minimum_availability_slack_bps: minimumSlack,
        open_task_count_at_candidate_warehouses: [...used.values()].reduce(
          (total, warehouse) => total + warehouse.workload,
          0,
        ),
      },
    });
  }

  return [...ranked.values()]
    .sort(
      (a, b) =>
        a.components.warehouse_count - b.components.warehouse_count ||
        a.components.changed_allocation_line_count -
          b.components.changed_allocation_line_count ||
        b.components.minimum_availability_slack_bps -
          a.components.minimum_availability_slack_bps ||
        a.components.open_task_count_at_candidate_warehouses -
          b.components.open_task_count_at_candidate_warehouses ||
        a.signature.localeCompare(b.signature),
    )
    .slice(0, 20);
}
