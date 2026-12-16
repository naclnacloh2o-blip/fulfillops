const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  NotificationsService,
} = require("../dist/src/modules/control/notifications.service.js");
const {
  validateNotificationList,
} = require("../dist/src/modules/control/notifications.validation.js");

function notification(id, userId, readAt = null) {
  return {
    id,
    userId,
    alertId: "alert-1",
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
    readAt,
    alert: {
      id: "alert-1",
      ruleCode: "TASK_BLOCKED",
      entityType: "WAREHOUSE_TASK",
      entityId: "task-1",
      severity: "HIGH",
      status: "OPEN",
      firstDetectedAt: new Date("2026-12-01T10:00:00.000Z"),
    },
  };
}

test("notification list validates bounded pagination", () => {
  assert.deepEqual(
    validateNotificationList({ page: "2", page_size: "50" }),
    { page: 2, page_size: 50 },
  );
  assert.deepEqual(validateNotificationList({}), { page: 1, page_size: 20 });
  assert.throws(
    () => validateNotificationList({ page_size: 101 }),
    (error) => error.getStatus() === 400,
  );
  assert.throws(
    () => validateNotificationList({ unread_only: "true" }),
    (error) => error.getStatus() === 400,
  );
});

test("marking read is user-scoped and idempotent", async () => {
  const record = notification("notification-1", "user-1");
  const calls = [];
  const database = {
    userNotification: {
      findFirst: async ({ where }) => {
        calls.push({ operation: "findFirst", where });
        return where.userId === record.userId && where.id === record.id
          ? { ...record }
          : null;
      },
      updateMany: async ({ where, data }) => {
        calls.push({ operation: "updateMany", where });
        if (where.userId !== record.userId || where.id !== record.id) {
          return { count: 0 };
        }
        record.readAt = data.readAt;
        return { count: 1 };
      },
    },
  };
  const service = new NotificationsService(database);

  const first = await service.markRead(record.id, record.userId);
  const second = await service.markRead(record.id, record.userId);
  assert.ok(first.read_at);
  assert.equal(second.read_at, first.read_at);
  assert.ok(
    calls
      .filter((call) => call.operation === "updateMany")
      .every((call) => call.where.userId === record.userId),
  );
  await assert.rejects(
    service.markRead(record.id, "other-user"),
    (error) => error.getStatus() === 404,
  );
});
