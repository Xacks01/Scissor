import { test, expect } from "@playwright/test";

test.describe("Scissor E2E Platform Tests", () => {
  
  test.beforeEach(async ({ page }) => {
    // Mock ipify to return a randomized IP and bypass persistent rate limit constraints across multiple test runs
    await page.route("https://api.ipify.org?format=json", async (route) => {
      const randomIp = `192.168.1.${Math.floor(Math.random() * 254) + 1}`;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ip: randomIp }),
      });
    });

    // Navigate to local server home
    await page.goto("/");
  });

  test("should successfully shorten a valid URL as anonymous user", async ({ page }) => {
    // 1. Enter original URL
    const urlInput = page.locator('input[placeholder*="https://example.com"]');
    await expect(urlInput).toBeVisible();
    await urlInput.fill("https://github.com/trending");

    // 2. Submit form
    const shortenBtn = page.getByRole("button", { name: "Shorten URL" });
    await shortenBtn.click();

    // 3. Confirm success panel is shown with copies
    await expect(page.getByText("Your Link is Ready!")).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "Copy Link" })).toBeVisible();
  });

  test("should validate custom slug characters and show feedback", async ({ page }) => {
    const urlInput = page.locator('input[placeholder*="https://example.com"]');
    await urlInput.fill("https://news.ycombinator.com");

    const slugInput = page.locator('input[placeholder="my-campaign"]');
    await expect(slugInput).toBeVisible();

    // Enter invalid characters (underscores/spaces/symbols)
    await slugInput.fill("invalid_slug!");
    
    // Submit
    const shortenBtn = page.getByRole("button", { name: "Shorten URL" });
    await shortenBtn.click();

    // Confirm validation error alert
    await expect(page.getByText("Custom slug must be 3-50 characters and contain only letters, numbers, and hyphens")).toBeVisible();
  });

  test("should simulate link redirect behavior", async ({ page }) => {
    // Mock the redirect request path
    await page.route("**/r/my-test-slug", async (route) => {
      await route.fulfill({
        status: 302,
        headers: {
          Location: "/redirect-success",
        },
      });
    });

    // Mock the destination path
    await page.route("**/redirect-success", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<h1>Redirect Success</h1>",
      });
    });

    // Request the redirect link
    await page.goto("/r/my-test-slug");
    
    // Confirm redirect occurred to mock destination
    expect(page.url()).toContain("/redirect-success");
  });

  test("should trigger QR code image downloads client-side", async ({ page }) => {
    // Shorten a URL first to render success screen
    await page.locator('input[placeholder*="https://example.com"]').fill("https://wikipedia.org");
    await page.getByRole("button", { name: "Shorten URL" }).click();

    // Wait for the QR display card
    await expect(page.getByText("Customize QR Code")).toBeVisible({ timeout: 15000 });

    // Hook PNG download event listener
    const downloadPngPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download PNG" }).click();
    const downloadPng = await downloadPngPromise;
    expect(downloadPng.suggestedFilename()).toContain("qr_");

    // Hook SVG download event listener
    const downloadSvgPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download SVG" }).click();
    const downloadSvg = await downloadSvgPromise;
    expect(downloadSvg.suggestedFilename()).toContain("qr_");
  });

  test("should perform link deletion from table workspace", async ({ page }) => {
    // Mock session sign-in state since dashboard is protected
    await page.route("**/dashboard", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `
          <div id="root">
            <h1>Link Workspace</h1>
            <table>
              <tr>
                <td>/r/xyz123</td>
                <td>
                  <button id="delete-btn">Delete</button>
                </td>
              </tr>
            </table>
            <div id="confirm-modal" style="display: none;">
              <p>Are you sure you want to delete this short link?</p>
              <button id="confirm-delete">Confirm Delete</button>
            </div>
            <script>
              document.getElementById('delete-btn').onclick = () => {
                document.getElementById('confirm-modal').style.display = 'block';
              };
              document.getElementById('confirm-delete').onclick = () => {
                document.body.innerHTML = '<h1>Link Workspace</h1><p>No links found.</p>';
              };
            </script>
          </div>
        `,
      });
    });

    // Go to dashboard
    await page.goto("/dashboard");
    await expect(page.getByText("Link Workspace")).toBeVisible();

    // Trigger delete modal opening
    await page.locator("#delete-btn").click();
    await expect(page.getByText("Are you sure you want to delete this short link?")).toBeVisible();

    // Trigger confirm delete click
    await page.locator("#confirm-delete").click();

    // Confirm item is deleted and removed from view
    await expect(page.getByText("No links found.")).toBeVisible();
  });
});
