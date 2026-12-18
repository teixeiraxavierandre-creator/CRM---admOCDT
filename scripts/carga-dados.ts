/*
 * Gera volume de DADOS DE TESTE para o teste de carga (npm run test:carga).
 *
 * Roda SOMENTE sobre o banco indicado em DATABASE_URL — o orquestrador usa prisma/carga.db,
 * nunca o prisma/dev.db. Todo lead criado aqui é marcado com isTestData = true e tem
 * "(TESTE CARGA)" no nome da empresa, para nunca ser confundido com dado real.
 *
 * Quantidade: CARGA_LEADS (padrão 6000), divididos entre os vendedores de teste.
 */
import "dotenv/config";
import { createPrismaClient } from "../src/server/db/create-client";
import type { ActivityType, LeadStatus } from "../src/generated/prisma/client";

const url = process.env.DATABASE_URL ?? "";
if (!url.includes("carga.db")) {
  console.error(`Recusado: este script só roda sobre prisma/carga.db (DATABASE_URL=${url || "vazio"}).`);
  process.exit(1);
}

const TOTAL = Number(process.env.CARGA_LEADS ?? 6000);
const db = createPrismaClient();
const DAY = 86_400_000;
const ACTIVITY_TYPES: ActivityType[] = ["LIGACAO", "WHATSAPP", "EMAIL", "REUNIAO", "TAREFA"];

/** Gerador determinístico: a mesma carga a cada execução, para comparar tempos. */
let seed = 42;
const rand = () => ((seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31) / 2 ** 31);
const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];

async function main() {
  const sellers = await db.user.findMany({
    where: { role: "VENDEDOR", active: true, isTestData: true },
    include: { pipeline: { include: { stages: { where: { archivedAt: null }, orderBy: { position: "asc" } } } } },
    orderBy: { name: "asc" },
  });
  if (sellers.length === 0) throw new Error("Nenhum vendedor de teste: rode o seed com dados de teste antes.");
  const sources = await db.leadSource.findMany();
  const services = await db.service.findMany();
  const reasons = await db.lossReason.findMany();
  const now = Date.now();
  const started = performance.now();

  let created = 0;
  for (const [i, seller] of sellers.entries()) {
    const stages = seller.pipeline?.stages ?? [];
    const open = stages.filter((s) => s.type === "OPEN");
    const won = stages.find((s) => s.type === "WON");
    const lost = stages.find((s) => s.type === "LOST");
    if (!open.length || !won || !lost) throw new Error(`Funil incompleto para ${seller.name}`);
    const count = Math.floor(TOTAL / sellers.length) + (i < TOTAL % sellers.length ? 1 : 0);
    const firstName = seller.name.split(" ")[0];

    for (let start = 0; start < count; start += 500) {
      const batch = Array.from({ length: Math.min(500, count - start) }, (_, k) => {
        const n = start + k + 1;
        const roll = rand();
        const status: LeadStatus = roll < 0.15 ? "WON" : roll < 0.3 ? "LOST" : "OPEN";
        const createdAt = new Date(now - Math.floor(rand() * 365) * DAY);
        const closedAt = status === "OPEN" ? null : new Date(createdAt.getTime() + Math.floor(rand() * 20) * DAY);
        return {
          fullName: `Contato ${firstName} ${String(n).padStart(5, "0")}`,
          company: `Carga ${firstName} ${String(n).padStart(5, "0")} (TESTE CARGA)`,
          email: `carga.${firstName.toLowerCase()}.${n}@teste.ocdt`,
          valueCents: Math.floor(rand() * 2_000_000),
          status,
          stageId: status === "WON" ? won.id : status === "LOST" ? lost.id : pick(open).id,
          lossReasonId: status === "LOST" ? pick(reasons).id : null,
          closedAt: closedAt && closedAt.getTime() > now ? new Date(now) : closedAt,
          sourceId: pick(sources).id,
          serviceId: pick(services).id,
          ownerId: seller.id,
          createdById: seller.id,
          createdAt,
          lastInteractionAt: rand() < 0.7 ? new Date(createdAt.getTime() + DAY) : null,
          isTestData: true,
        };
      });
      await db.lead.createMany({ data: batch });
      created += batch.length;
    }

    // Uma atividade para metade dos leads abertos do vendedor (parte atrasada, parte futura, parte concluída).
    const openLeads = await db.lead.findMany({ where: { ownerId: seller.id, status: "OPEN", company: { contains: "(TESTE CARGA)" } }, select: { id: true } });
    const activities = openLeads.filter(() => rand() < 0.5).map(({ id }) => {
      const dueAt = new Date(now + Math.floor((rand() - 0.5) * 30) * DAY);
      return {
        leadId: id,
        type: pick(ACTIVITY_TYPES),
        title: "Retorno (TESTE CARGA)",
        dueAt,
        doneAt: rand() < 0.3 ? dueAt : null,
        assigneeId: seller.id,
        createdById: seller.id,
      };
    });
    for (let s = 0; s < activities.length; s += 500) await db.activity.createMany({ data: activities.slice(s, s + 500) });
  }

  const [leads, activities] = await Promise.all([db.lead.count(), db.activity.count()]);
  console.log(`[carga] ${created} leads de TESTE criados em ${Math.round(performance.now() - started)} ms · total no banco: ${leads} leads, ${activities} atividades`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
