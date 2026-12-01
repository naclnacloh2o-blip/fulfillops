const assert = require("node:assert/strict");
const test = require("node:test");

const {
  validateAdminUserListQuery,
  validateCreateAdminUser,
  validateUpdateAdminUser,
} = require("../dist/src/modules/admin/admin-users.validation.js");
const {
  validateTaskReassignment,
} = require("../dist/src/modules/fulfillment/fulfillment.validation.js");
const {
  isCarrierModeEnabled,
} = require("../dist/src/modules/auth/auth.constants.js");
const { AuthService } = require("../dist/src/modules/auth/auth.service.js");

function expectApiError(fn, status, code) {
  assert.throws(fn, (error) => {
    assert.equal(error.getStatus(), status);
    assert.equal(error.getResponse().code, code);
    return true;
  });
}

test("TC-104/105: Admin user input normalizes safe fields and rejects DRIVER grant", () => {
  assert.deepEqual(
    validateCreateAdminUser({
      username: "  Admin.Second  ",
      full_name: "  Quản trị viên  ",
      password: "Twelve-Chars!",
      role: "ADMIN",
    }),
    {
      username: "admin.second",
      full_name: "Quản trị viên",
      password: "Twelve-Chars!",
      role: "ADMIN",
    },
  );
  expectApiError(
    () =>
      validateCreateAdminUser({
        username: "driver02",
        password: "Twelve-Chars!",
        role: "DRIVER",
      }),
    409,
    "LEGACY_DRIVER_GRANT_DISABLED",
  );
});

test("TC-104: Admin list filters and pagination are deterministic", () => {
  assert.deepEqual(
    validateAdminUserListQuery({
      q: " kho ",
      role: "WAREHOUSE_STAFF",
      active: "false",
      page: "2",
      page_size: "100",
      sort: "username_asc",
    }),
    {
      q: "kho",
      role: "WAREHOUSE_STAFF",
      active: false,
      page: 2,
      page_size: 100,
      sort: "username_asc",
    },
  );
});

test("TC-105/106: Admin PATCH requires version and a real change", () => {
  assert.deepEqual(
    validateUpdateAdminUser({
      expected_version: 3,
      active: false,
      new_password: "Replacement-12!",
    }),
    {
      expected_version: 3,
      active: false,
      new_password: "Replacement-12!",
    },
  );
  expectApiError(
    () => validateUpdateAdminUser({ expected_version: 3 }),
    422,
    "VALIDATION_FAILED",
  );
});

test("TC-107: Warehouse task handoff validates version, assignee and trimmed reason", () => {
  const assignee = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(
    validateTaskReassignment({
      expected_version: 4,
      assignee_id: assignee,
      reason: "  Tài khoản cũ đã bị khóa  ",
    }),
    {
      expected_version: 4,
      assignee_id: assignee,
      reason: "Tài khoản cũ đã bị khóa",
    },
  );
});

test("carrier mode flag is explicit and defaults off", () => {
  const before = process.env.FULFILLOPS_CARRIER_MODE;
  delete process.env.FULFILLOPS_CARRIER_MODE;
  assert.equal(isCarrierModeEnabled(), false);
  process.env.FULFILLOPS_CARRIER_MODE = "1";
  assert.equal(isCarrierModeEnabled(), true);
  process.env.FULFILLOPS_CARRIER_MODE = "true";
  assert.equal(isCarrierModeEnabled(), false);
  if (before === undefined) delete process.env.FULFILLOPS_CARRIER_MODE;
  else process.env.FULFILLOPS_CARRIER_MODE = before;
});

test("carrier mode invalidates a legacy DRIVER session while legacy mode keeps it", async () => {
  const database = {
    session: {
      findUnique: async () => ({
        id: "session-1",
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        user: {
          id: "driver-1",
          username: "driver01",
          role: "DRIVER",
          active: true,
        },
      }),
    },
  };
  const service = new AuthService(database);
  const before = process.env.FULFILLOPS_CARRIER_MODE;
  delete process.env.FULFILLOPS_CARRIER_MODE;
  assert.equal(
    (await service.authenticateSession("token")).user.role,
    "DRIVER",
  );
  process.env.FULFILLOPS_CARRIER_MODE = "1";
  await assert.rejects(
    service.authenticateSession("token"),
    (error) =>
      error.getStatus() === 401 &&
      error.getResponse().code === "AUTHENTICATION_REQUIRED",
  );
  if (before === undefined) delete process.env.FULFILLOPS_CARRIER_MODE;
  else process.env.FULFILLOPS_CARRIER_MODE = before;
});
