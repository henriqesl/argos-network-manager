import { expect, test } from "@playwright/test";


const e2ePassword = process.env.ARGOS_E2E_PASSWORD;


async function signIn(page) {
  await page.goto("/");
  await page.getByLabel("Usuário").fill("e2e-admin");
  await page.getByLabel("Senha", { exact: true }).fill(e2ePassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Painel da frota" }))
    .toBeVisible();
}


async function navigateTo(page, name, isMobile) {
  if (isMobile) {
    await page.getByRole("button", { name: "Abrir navegação" }).click();
  }
  await page.getByRole("button", { name, exact: true }).click();
}


test("rejects invalid credentials and accepts an administrator", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Usuário").fill("e2e-admin");
  await page.getByLabel("Senha", { exact: true }).fill("invalid-password");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert"))
    .toContainText("Usuário ou senha inválidos");

  await page.getByLabel("Senha", { exact: true }).fill(e2ePassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Painel da frota" }))
    .toBeVisible();
});


test("supports a fixed TV dashboard without overflow", async (
  { page, isMobile },
) => {
  test.skip(isMobile, "TV mode is available on large screens.");
  await signIn(page);

  await page.getByRole("button", { name: "Ativar modo TV" }).click();
  await expect(page.getByRole("button", { name: "Sair do modo TV" }))
    .toBeVisible();
  await expect(page.getByText("Disponibilidade atual")).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => (
    document.documentElement.scrollWidth > window.innerWidth
  ));
  expect(hasHorizontalOverflow).toBe(false);

  await page.getByRole("button", { name: "Sair do modo TV" }).click();
});


test("navigates protected operations without horizontal overflow", async (
  { page, isMobile },
  testInfo,
) => {
  await signIn(page);

  await navigateTo(page, "Monitoramento", isMobile);
  await expect(page.getByRole("heading", { name: "Histórico de métricas" }))
    .toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(
    page.locator("h3:visible, td:visible").filter({ hasText: "Filial Norte" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("observability.png"),
    fullPage: true,
  });

  await navigateTo(page, "Alertas", isMobile);
  await expect(page.getByRole("heading", { name: "Alertas operacionais" }))
    .toBeVisible();

  await navigateTo(page, "Auditoria", isMobile);
  await expect(page.getByRole("heading", { name: "Histórico de auditoria" }))
    .toBeVisible();

  if (isMobile) {
    await page.getByRole("button", { name: "Abrir navegação" }).click();
  }
  await page.getByRole("button", { name: "ENG", exact: true }).first().click();
  if (isMobile) {
    await page.getByRole("button", { name: "Close navigation" }).click();
  }
  await expect(page.getByRole("heading", { name: "Audit history" }))
    .toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(() => (
    document.documentElement.scrollWidth > window.innerWidth
  ));
  expect(hasHorizontalOverflow).toBe(false);

  await page.screenshot({
    path: testInfo.outputPath("workspace.png"),
    fullPage: true,
  });

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in to ARGOS" }))
    .toBeVisible();
});
