import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const E2E_OTP_LOG = path.resolve(".local-mysql/api-e2e.log");

function extractLatestOtpForPhone(phoneLast4: string): string {
  if (!fs.existsSync(E2E_OTP_LOG)) {
    throw new Error(`API E2E log not found at ${E2E_OTP_LOG}`);
  }
  const buf = fs.readFileSync(E2E_OTP_LOG);
  const isUtf16Le = buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe;
  const text = isUtf16Le ? buf.subarray(2).toString("utf16le") : buf.toString("utf8");
  const lines = text.split(/\r?\n/).reverse();
  for (const line of lines) {
    if (line.includes("[DEV-ONLY OTP]") && line.includes(phoneLast4)) {
      const jsonMatch = line.match(/"otp"\s*:\s*"([0-9]{6})"/);
      if (jsonMatch?.[1]) return jsonMatch[1];
      const msgMatch = line.match(/at [^:]+:\s*([0-9]{6})/);
      if (msgMatch?.[1]) return msgMatch[1];
    }
  }
  throw new Error(`Could not find dev OTP in ${E2E_OTP_LOG} for phone ending in ${phoneLast4}`);
}

test.describe("SwaadSetu Full-Stack Customer-to-Kitchen Workflows", () => {
  test("Workflows A-D: QR -> Virtual Waiter -> Customize -> OTP -> Staff Approval -> Kitchen Ready -> Served -> Bill & Review", async ({
    browser,
  }) => {
    const customerContext = await browser.newContext();
    const staffContext = await browser.newContext();
    const kitchenContext = await browser.newContext();

    const customerPage = await customerContext.newPage();
    const staffPage = await staffContext.newPage();
    const kitchenPage = await kitchenContext.newPage();

    // 1. Workflow A: Customer opens QR link for Table T-01 at The Swaad House
    await customerPage.goto("/r/the-swaad-house?t=demo-t01-swaad-house");
    await expect(customerPage.getByRole("heading", { name: "The Swaad House" })).toBeVisible();
    await expect(customerPage.getByText("Verified Table: T-01")).toBeVisible();

    // Enter 3D Dining Room & Menu
    await customerPage.getByRole("link", { name: /Enter 3D Dining Room/i }).click();
    await expect(customerPage).toHaveURL(/\/r\/the-swaad-house\/menu/);

    // Verify 3D Interactive Dining Room renders (WebGL canvas + Host & Virtual Waiter button)
    await expect(
      customerPage.getByRole("button", { name: /Host & Virtual Waiter/i }),
    ).toBeVisible();

    // Open Virtual Waiter and filter Vegetarian
    await customerPage
      .locator("header")
      .getByRole("button", { name: /Virtual Waiter/i })
      .click();
    await expect(customerPage.getByRole("dialog", { name: /Virtual Waiter/i })).toBeVisible();
    await customerPage.getByRole("button", { name: "Vegetarian", exact: true }).click();
    await expect(customerPage.getByText(/Found \d+ matching/i)).toBeVisible();
    await customerPage.getByRole("button", { name: /Skip/i }).click();

    // Switch to Menu Grid or walk to Starters & Chaats to select "Smoked Tandoori Paneer Tikka"
    await customerPage.getByRole("button", { name: "Menu Grid" }).click();
    const paneerCard = customerPage
      .locator(".rounded-xl")
      .filter({ hasText: "Smoked Tandoori Paneer Tikka" })
      .first();
    await paneerCard.getByRole("button", { name: /Customize/i }).click();

    await expect(customerPage.getByRole("dialog")).toBeVisible();
    await customerPage.getByRole("button", { name: /10 Pieces/i }).click();
    await customerPage.getByRole("button", { name: /Extra Spicy/i }).click();
    await customerPage.getByRole("button", { name: /Add to Cart/i }).click();

    // Open Cart and proceed to Verification & Checkout
    await customerPage.getByRole("button", { name: "Open Cart" }).click();
    await expect(customerPage.getByText("Your Table Cart")).toBeVisible();
    await customerPage.getByRole("button", { name: /Proceed to Verification/i }).click();

    const uniqueLast4 = String(Math.floor(1000 + Math.random() * 9000));
    const testPhone = `+91987654${uniqueLast4}`;
    await customerPage.getByLabel("Your Name").fill("E2E Guest Priya");
    await customerPage.getByLabel(/Mobile Number/i).fill(testPhone);
    await customerPage.getByRole("button", { name: /Send OTP/i }).click();
    await expect(customerPage.getByLabel(/Enter 6-Digit OTP/i)).toBeVisible();

    // Read dev-mode OTP from server log
    await expect
      .poll(() => {
        try {
          return extractLatestOtpForPhone(uniqueLast4);
        } catch {
          return "";
        }
      })
      .toMatch(/^[0-9]{6}$/);

    const otp = extractLatestOtpForPhone(uniqueLast4);
    await customerPage.getByLabel(/Enter 6-Digit OTP/i).fill(otp);
    await customerPage.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(customerPage.getByRole("button", { name: "Verified" })).toBeVisible();

    await customerPage.getByRole("button", { name: /Confirm & Place Order/i }).click();
    await expect(customerPage).toHaveURL(/\/r\/the-swaad-house\/track\//);
    await expect(customerPage.getByText("PENDING APPROVAL")).toBeVisible();

    const orderNumberText = await customerPage.locator("h1").innerText();
    const orderNumber = orderNumberText.replace("Order ", "").trim();

    // 2. Workflow B: Staff logs in, sees the pending order, and approves it
    await staffPage.goto("/login");
    await staffPage.getByLabel("Email").fill("staff@swaadhouse.dev");
    await staffPage.getByLabel("Password").fill("StaffPass!2026");
    await staffPage.getByRole("button", { name: /Sign In/i }).click();
    await expect(staffPage).toHaveURL(/\/restaurant/);

    await staffPage.goto("/restaurant/orders");
    const staffOrderCard = staffPage.locator(".rounded-xl").filter({ hasText: orderNumber }).last();
    await expect(staffOrderCard).toBeVisible();
    await staffOrderCard.getByRole("button", { name: /Approve/i }).click();

    // Customer live tracking updates to CONFIRMED
    await expect(customerPage.getByText("CONFIRMED", { exact: true })).toBeVisible({
      timeout: 10000,
    });

    // 3. Workflow C: Kitchen logs in, starts preparation, marks ready
    await kitchenPage.goto("/login");
    await kitchenPage.getByLabel("Email").fill("kitchen@swaadhouse.dev");
    await kitchenPage.getByLabel("Password").fill("KitchenPass!2026");
    await kitchenPage.getByRole("button", { name: /Sign In/i }).click();
    await expect(kitchenPage).toHaveURL(/\/kitchen/);

    const kitchenTicket = kitchenPage
      .locator(".rounded-xl")
      .filter({ hasText: orderNumber })
      .last();
    await expect(kitchenTicket).toBeVisible();
    await kitchenTicket.getByRole("button", { name: /Start Preparation/i }).click();
    await expect(customerPage.getByText("PREPARING", { exact: true })).toBeVisible({
      timeout: 10000,
    });

    await kitchenPage
      .locator(".rounded-xl")
      .filter({ hasText: orderNumber })
      .last()
      .getByRole("button", { name: /Mark Ready/i })
      .click();
    await expect(customerPage.getByText("READY", { exact: true })).toBeVisible({ timeout: 10000 });

    // 4. Workflow D: Staff marks order Served -> Customer views bill & submits review
    await staffPage.reload();
    await staffPage
      .locator(".rounded-xl")
      .filter({ hasText: orderNumber })
      .last()
      .getByRole("button", { name: /Mark Served/i })
      .click();

    await expect(customerPage.getByText("SERVED", { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(customerPage.getByText("Order Bill & Summary")).toBeVisible();
    await expect(customerPage.getByText("Share Your Dining Feedback")).toBeVisible();

    await customerPage.getByPlaceholder(/How were the flavors/i).fill("Hot, fresh, and fast!");
    await customerPage.getByRole("button", { name: /Submit Feedback/i }).click();
    await expect(customerPage.getByText(/Submitted \(5\/5\)/i)).toBeVisible();

    await customerContext.close();
    await staffContext.close();
    await kitchenContext.close();
  });

  test("Workflow E: Clean Homepage & Security / Tenant Isolation via UI + API checks", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Register Restaurant/i }).first()).toBeVisible();
    await expect(page.getByText("Customer Table Demo")).toHaveCount(0);
    await expect(page.getByText("Kitchen Display", { exact: true })).toHaveCount(0);

    const badQr = await request.get(
      `${API_BASE}/api/v1/public/tables/resolve?slug=the-swaad-house&token=invalid-token-12345`,
    );
    expect(badQr.status()).toBe(404);
  });

  test("Workflow F: Surya Cafe 3D Interactive Room — roam stations & select dishes easily", async ({
    page,
  }) => {
    await page.goto("/r/surya-cafe?t=UhbZnpUTxsMMJcbYJcyeL3-Hay0jF9I1");
    await expect(page.getByRole("heading", { name: "Surya Cafe" })).toBeVisible();
    await page.getByRole("link", { name: /Enter 3D Dining Room/i }).click();
    await expect(page).toHaveURL(/\/r\/surya-cafe\/menu/);

    // Verify Floor Radar & Station Tasting Counter in 3D Room
    await expect(page.getByText(/Floor Radar/i)).toBeVisible();
    await page.getByRole("button", { name: /Pizza/i }).first().click();
    await expect(page.getByRole("heading", { name: /Pizza Tasting Counter/i })).toBeVisible();

    // Select Margherita Pizza directly from the 3D Station Tasting Tray
    await page
      .getByRole("button", { name: /Margherita Pizza/i })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: /Add to Cart/i }).click();
    await expect(page.getByRole("button", { name: "Open Cart" })).toContainText("Cart (1)");
  });
});
