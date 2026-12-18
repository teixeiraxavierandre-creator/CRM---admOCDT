import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

export const PASSWORD = "TesteOCDT2026";
export const USERS = {
  admin: "marcos@teste.ocdt",
  gestor: "juliana@teste.ocdt",
  ana: "ana@teste.ocdt",
  bruno: "bruno@teste.ocdt",
  camila: "camila@teste.ocdt",
} as const;
export type Who = keyof typeof USERS;
export const stateFile = (who: Who) => `e2e/.auth/${who}.json`;

/** Erros de console que são esperados (páginas 404/403 testadas de propósito). */
const IGNORED = /404|Not Found|403|Forbidden/i;

/**
 * `test` com duas extras:
 * - `as(who)`: abre uma página já logada como aquele perfil;
 * - todo teste falha se aparecer erro de JavaScript ou erro de console em qualquer página aberta.
 */
export const test = base.extend<{ as: (who: Who) => Promise<Page>; pageErrors: string[] }>({
  pageErrors: async ({}, use) => {
    const errors: string[] = [];
    await use(errors);
    expect(errors, "erros de console/JavaScript durante o teste").toEqual([]);
  },
  as: async ({ browser, pageErrors }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (who) => {
      const ctx = await browser.newContext({ storageState: stateFile(who) });
      contexts.push(ctx);
      const page = await ctx.newPage();
      watch(page, pageErrors, who);
      return page;
    });
    for (const c of contexts) await c.close();
  },
  page: async ({ page, pageErrors }, use) => {
    watch(page, pageErrors, "anônimo");
    await use(page);
  },
});
export { expect };

export function watch(page: Page, errors: string[], label: string) {
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !IGNORED.test(m.text())) errors.push(`${label}: ${m.text()}`);
  });
}

/** Login pela tela (sem reaproveitar sessão). */
export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.fill("#login-email", email);
  await page.fill("#login-password", password);
  await page.click('button[type="submit"]');
}

/** Abre uma rota e espera o título principal da página. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.locator("h1").first().waitFor();
  await page.waitForLoadState("networkidle");
  return main(page).innerText();
}

export const main = (page: Page) => page.locator("#conteudo");
export const dialog = (page: Page) => page.locator("dialog[open]");

/** Espera a tela atualizar depois de uma ação (server action + revalidação). */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.waitForLoadState("networkidle");
}

export async function newPageFor(browser: Browser, who: Who, errors: string[]) {
  const ctx = await browser.newContext({ storageState: stateFile(who) });
  const page = await ctx.newPage();
  watch(page, errors, who);
  return page;
}

/** Nome único para dados criados pelos testes (sempre marcado como TESTE). */
export const unique = (label: string) => `${label} ${Date.now().toString(36)} (TESTE E2E)`;

/** Endereço da ficha de um lead, achado pela busca (os IDs são gerados pelo banco). */
export async function leadHref(page: Page, company: string) {
  await open(page, "/leads?q=" + encodeURIComponent(company));
  const href = await main(page).getByRole("link", { name: company }).first().getAttribute("href");
  if (!href) throw new Error(`lead não encontrado na busca: ${company}`);
  return href;
}

/** A tela "não encontrado" aparece e nenhum dado do lead vaza no HTML. */
export async function expectNotFound(page: Page, ...secrets: string[]) {
  await expect(page.getByRole("heading", { name: /não encontrado/i })).toBeVisible();
  const html = await page.content();
  for (const s of secrets) expect(html, `dado vazando: ${s}`).not.toContain(s);
}
