/* Segurança: cabeçalhos HTTP, acesso a dados de outro vendedor, ações forjadas e registro das tentativas. */
import { expect, expectNotFound, leadHref, main, open, test } from "./helpers";

test("cabeçalhos de segurança em todas as respostas", async ({ request }) => {
  for (const path of ["/login", "/dashboard", "/leads"]) {
    const r = await request.get(path, { maxRedirects: 0 });
    const h = r.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBeTruthy();
    expect(h["x-powered-by"]).toBeUndefined();
  }
});

test("sem login: páginas e exportação mandam para o login, guardando o destino", async ({ page, request }) => {
  await page.goto("/leads/qualquer-id");
  await page.waitForURL(/\/login\?next=%2Fleads%2Fqualquer-id/);
  const r = await request.get("/auditoria/exportar", { maxRedirects: 0 });
  expect([302, 303, 307, 308, 401]).toContain(r.status());
});

test("vendedora não vê lead de outro vendedor: nem lista, nem busca, nem URL, nem HTML", async ({ as }) => {
  const cantina = await leadHref(await as("admin"), "Cantina da Nona");
  const page = await as("ana");
  let text = await open(page, "/leads");
  for (const own of ["Bistrô Alecrim", "Paiva Imóveis"]) expect(text).toContain(own);
  for (const other of ["Cantina da Nona", "GR Brindes", "Moda Carol"]) expect(text).not.toContain(other);
  text = await open(page, "/leads?q=Cantina");
  expect(text).not.toContain("Cantina da Nona");
  await page.goto(cantina);
  await expectNotFound(page, "Cantina da Nona", "Fernanda Lopes");
  const exp = await page.request.get("/auditoria/exportar");
  expect(exp.status()).toBe(403);
});

test("ação de administrador reenviada com a sessão da vendedora é recusada", async ({ as }) => {
  const admin = await as("admin");
  const ana = await as("ana");
  await open(admin, "/usuarios");
  let captured: { headers: Record<string, string>; body: Buffer } | undefined;
  admin.on("request", (r) => {
    if (r.method() === "POST" && r.headers()["next-action"]) captured = { headers: r.headers(), body: r.postDataBuffer()! };
  });
  const email = `seg.e2e.${Date.now()}@teste.ocdt`;
  await admin.getByRole("button", { name: "Novo usuário" }).click();
  await admin.fill("#uf-name", "Criado Pelo Admin E2E");
  await admin.fill("#uf-email", email);
  await admin.selectOption("#uf-role", "GESTOR");
  await admin.fill("#uf-pass", "Provisoria2026");
  await admin.getByRole("button", { name: "Criar usuário" }).click();
  await admin.getByText("Usuário criado").first().waitFor();
  expect(captured).toBeTruthy();

  const forged = captured!.body.toString("latin1").replaceAll(email, "invasor.e2e@teste.ocdt").replaceAll("GESTOR", "ADMIN");
  const headers = { ...captured!.headers };
  delete headers.cookie;
  delete headers["content-length"];
  const cookie = (await ana.context().cookies()).find((c) => c.name === "ocdt_session")!;
  const res = await ana.request.post("/usuarios", { headers: { ...headers, cookie: `ocdt_session=${cookie.value}` }, data: Buffer.from(forged, "latin1") });
  expect(await res.text()).toContain("Somente o administrador");
  const text = await open(admin, "/usuarios");
  expect(text).not.toContain("invasor.e2e@teste.ocdt");
  expect(text).toContain(email);
});

test("tentativas negadas ficam registradas na auditoria com o autor", async ({ as }) => {
  const duarte = await leadHref(await as("admin"), "Duarte Construtora");
  const ana = await as("ana");
  await ana.goto("/auditoria");
  await ana.goto(duarte);
  await expectNotFound(ana, "Duarte Construtora");
  const admin = await as("admin");
  await open(admin, "/auditoria?categoria=security");
  const rows = await main(admin).locator("details summary").allInnerTexts();
  expect(rows.some((r) => r.includes("Ana Souza") && r.includes("página Auditoria"))).toBe(true);
  expect(rows.some((r) => r.includes("Ana Souza") && r.includes("lead fora do seu alcance"))).toBe(true);
});
