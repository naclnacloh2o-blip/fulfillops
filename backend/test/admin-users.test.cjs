const assert = require("node:assert/strict");
const test = require("node:test");

const {
  validateAdminUserListQuery,
  validateCreateAdminUser,
  validateUpdateAdminUser,
} = require("../dist/src/modules/admin/admin-users.validation.js");
const { AuthService } = require("../dist/src/modules/auth/auth.service.js");
const { USER_ROLES } = require("../dist/src/modules/auth/auth.types.js");

function expectApiError(fn, status, code) {
  assert.throws(fn, (error) => {
    assert.equal(error.getStatus(), status);
    assert.equal(error.getResponse().code, code);
    return true;
  });
}

test("TC-008: three current roles can be provisioned while DRIVER remains legacy-only", () => {
  assert.equal(USER_ROLES.includes("ADMIN"), true);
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

test("TC-008: account filters normalize deterministic paging and role values", () => {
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

test("TC-009/010/011: updates require a version and an actual supported change", () => {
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
  expectApiError(
    () => validateUpdateAdminUser({ expected_version: 1, role: "DRIVER" }),
    409,
    "LEGACY_DRIVER_GRANT_DISABLED",
  );
});

test("TC-011: login creates no session if credentials change after verification", async () => {
  const user = {
    id: "11111111-1111-4111-8111-111111111111",
    username: "admin01",
    passwordHash:
      "scrypt$v=1$N=32768$r=8$p=3$maxmem=67108864$salt=ZnVsZmlsbG9wcy1kdW1teQ$hash=uZDsllpclqAHoETZpAkfhCpHQ6dfwORJTnf0V9KYWmI",
    role: "ADMIN",
    active: true,
    version: 4,
  };
  let createCalled = false;
  const database = {
    user: { findUnique: async () => user },
    $transaction: async (work) =>
      work({
        user: {
          updateMany: async ({ where }) => {
            assert.deepEqual(where, {
              id: user.id,
              active: true,
              version: 4,
              passwordHash: user.passwordHash,
              role: "ADMIN",
            });
            return { count: 0 };
          },
        },
        session: {
          create: async () => {
            createCalled = true;
            return { id: "unexpected" };
          },
        },
      }),
  };
  const service = new AuthService(database);
  await assert.rejects(
    service.login("admin01", "FulfillOps-Dummy"),
    (error) =>
      error.getStatus() === 401 &&
      error.getResponse().code === "INVALID_CREDENTIALS",
  );
  assert.equal(createCalled, false);
});
