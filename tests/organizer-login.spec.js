import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";

test("показывает и скрывает пароль", async ({ page }) => {
  await page.goto("/secret-santa/");

  const password = page.locator("#organizer-password");
  const showPassword = page.getByRole("checkbox", {
    name: "Показать пароль",
  });

  await expect(password).toHaveAttribute("type", "password");
  await showPassword.check();
  await expect(password).toHaveAttribute("type", "text");
  await showPassword.uncheck();
  await expect(password).toHaveAttribute("type", "password");
});

test("показывает сообщение при ошибке входа", async ({ page }) => {
  let authRequestIntercepted = false;

  await page.route("**/identitytoolkit.googleapis.com/**", async (route) => {
    authRequestIntercepted = true;
    await route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: 400, message: "INVALID_PASSWORD" },
      }),
    });
  });

  await page.goto("/secret-santa/");
  await page.getByLabel("Email").fill("santa@example.com");
  await page.locator("#organizer-password").fill("wrong-password");

  const loginButton = page.getByRole("button", { name: "Войти" });
  await expect(loginButton).toBeEnabled();
  await loginButton.click();

  await expect(page.getByRole("alert")).toHaveText(
    "Не удалось войти. Проверьте email и пароль.",
  );
  expect(authRequestIntercepted).toBe(true);
});

test("после входа организатор может добавить и удалить участника", async ({
  page,
}) => {
  let authRequestIntercepted = false;
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: "test-organizer",
      user_id: "test-organizer",
      exp: now + 3600,
      auth_time: now,
    }),
  ).toString("base64url");

  const idToken = `e30.${payload}.test-signature`;
  await page.route("**/identitytoolkit.googleapis.com/**", async (route) => {
    const url = route.request().url();

    if (url.includes("/accounts:lookup")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          users: [
            {
              localId: "test-organizer",
              email: "santa@example.com",
              displayName: "",
              passwordHash: "test-hash",
              providerUserInfo: [
                {
                  providerId: "password",
                  federatedId: "santa@example.com",
                  email: "santa@example.com",
                  rawId: "santa@example.com",
                },
              ],
            },
          ],
        }),
      });
      return;
    }

    authRequestIntercepted = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        localId: "test-organizer",
        email: "santa@example.com",
        displayName: "",
        idToken,
        registered: true,
        refreshToken: "test-refresh-token",
        expiresIn: "3600",
      }),
    });
  });

  await page.goto("/secret-santa/");
  await page.getByLabel("Email").fill("santa@example.com");
  await page.locator("#organizer-password").fill("test-password");

  const authResponse = page.waitForResponse(
    (response) =>
      response.url().includes("identitytoolkit.googleapis.com") &&
      response.request().method() === "POST",
  );

  await page.getByRole("button", { name: "Войти" }).click();
  await authResponse;
  expect(authRequestIntercepted).toBe(true);

  await expect(
    page.getByRole("heading", { name: "Кто участвует?" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "+ Добавить участника" }).click();
  await expect(
    page.getByRole("textbox", { name: "Имя участника 3" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Удалить участника 3" }).click();
  await expect(
    page.getByRole("textbox", { name: "Имя участника 3" }),
  ).toHaveCount(0);
});
