"""Shared local Playwright session and HTTP helpers for fulfillment tests."""
import os
import re

from playwright.sync_api import expect

BASE = os.environ.get("AUTH_UI_REAL_BASE_URL", "")
if not re.fullmatch(r"http://(?:127\.0\.0\.1|localhost):\d+", BASE):
    raise SystemExit("AUTH_UI_REAL_BASE_URL must point to the local Vite test server.")
if os.environ.get("FULFILLOPS_TEST_ALLOW_WRITES") != "yes":
    raise SystemExit("Use a disposable local setup and set FULFILLOPS_TEST_ALLOW_WRITES=yes.")
PASSWORD = os.environ.get("FULFILLOPS_DEMO_PASSWORD", "FulfillOps-Demo-2026!")


def login(browser, username):
    page = browser.new_page(viewport={"width": 1360, "height": 960})
    page.goto(BASE)
    page.get_by_label("Tên đăng nhập").fill(username)
    page.get_by_label("Mật khẩu", exact=True).fill(PASSWORD)
    page.get_by_role("button", name="Đăng nhập").click()
    expect(page.get_by_text(re.compile(f"Xin chào, {username}"))).to_be_visible()
    return page


def request(page, method, path, data=None, status=200):
    headers = {}
    if method != "GET":
        csrf = next(cookie["value"] for cookie in page.context.cookies() if cookie["name"] == "fulfillops_csrf")
        headers = {"Origin": BASE, "X-CSRF-Token": csrf}
    response = page.request.fetch(BASE + "/api" + path, method=method, data=data, headers=headers)
    assert response.status == status, (response.status, response.text())
    return response.json()
