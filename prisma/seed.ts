/*
 * Seed do CRM OCDT.
 *
 * 1. Configuração padrão (sempre): motivos de perda, origens e serviços.
 * 2. Dados de TESTE (opcional): usuários, funis, leads, atividades, histórico,
 *    transferências e auditoria — todos marcados com isTestData = true e com
 *    e-mails no domínio fictício @teste.ocdt.
 *
 * Execução:  npm run db:seed
 * Sem dados de teste:  SEED_TEST_DATA=false npm run db:seed
 * O seed é idempotente: rodar de novo não duplica nada.
 */
import "dotenv/config";
import { createPrismaClient } from "../src/server/db/create-client";
import { hashPassword } from "../src/server/auth/password";
import { DEFAULT_LOSS_REASONS, DEFAULT_SERVICES, DEFAULT_SOURCES, DEFAULT_STAGES, TEST_PASSWORD } from "../src/server/defaults";
import type { ActivityType, Role, TimelineType } from "../src/generated/prisma/client";
import * as T from "../src/lib/demo/data";

const db = createPrismaClient();


async function seedLists() {
  const lists = [
    { model: db.lossReason, items: DEFAULT_LOSS_REASONS },
    { model: db.leadSource, items: DEFAULT_SOURCES },
    { model: db.service, items: DEFAULT_SERVICES },
  ] as const;
  for (const { model, items } of lists) {
    for (const [position, name] of items.entries()) {
      // @ts-expect-error — os três modelos têm a mesma forma (name, position)
      await model.upsert({ where: { name }, update: {}, create: { name, position } });
    }
  }
}

const TIMELINE_MAP: Record<string, TimelineType> = {
  CRIADO: "CRIADO",
  ETAPA: "ETAPA",
  NOTA: "NOTA",
  ATIVIDADE: "ATIVIDADE_CONCLUIDA",
  TRANSFERENCIA: "TRANSFERENCIA",
  GANHO: "GANHO",
  PERDIDO: "PERDIDO",
  EDITADO: "EDITADO",
};

async function seedTestData() {
  const testHash = await hashPassword(TEST_PASSWORD);
  // Bancos criados na Etapa 4 tinham contas de teste sem senha: define a senha de teste.
  const fixed = await db.user.updateMany({ where: { isTestData: true, passwordHash: { startsWith: "!" } }, data: { passwordHash: testHash, mustChangePassword: false } });
  if (fixed.count) console.log(`• Senha de teste definida para ${fixed.count} conta(s) de teste.`);

  if (await db.user.count({ where: { isTestData: true } })) {
    console.log("• Dados de teste já existem — nada a fazer (use npm run db:reset para recriar).");
    return;
  }

  await db.$transaction(async (tx) => {
    // Usuários (gestor antes dos vendedores, por causa do vínculo managerId)
    const userId = new Map<string, string>();
    const ordered = [...T.USERS].sort((a, b) => (a.role === "VENDEDOR" ? 1 : 0) - (b.role === "VENDEDOR" ? 1 : 0));
    for (const u of ordered) {
      const created = await tx.user.create({
        data: {
          name: u.name,
          email: u.email.toLowerCase(),
          passwordHash: testHash,
          mustChangePassword: false,
          role: u.role as Role,
          jobTitle: u.jobTitle,
          active: u.active,
          deactivatedAt: u.active ? null : new Date("2026-11-26T10:00:00-03:00"),
          lastLoginAt: new Date(u.lastLoginAt),
          managerId: u.managerId ? userId.get(u.managerId) : null,
          isTestData: true,
        },
      });
      userId.set(u.id, created.id);
    }
    const uid = (demoId: string) => userId.get(demoId)!;

    // Um funil por vendedor, com as etapas padrão
    const stageByOwner = new Map<string, string[]>(); // dono → ids das etapas na ordem padrão
    for (const u of T.USERS.filter((x) => x.role === "VENDEDOR")) {
      const pipeline = await tx.pipeline.create({
        data: {
          ownerId: uid(u.id),
          stages: { create: DEFAULT_STAGES.map((s, position) => ({ ...s, position })) },
        },
        include: { stages: { orderBy: { position: "asc" } } },
      });
      stageByOwner.set(u.id, pipeline.stages.map((s) => s.id));
    }
    const stageId = (ownerDemoId: string, demoStageId: string) =>
      stageByOwner.get(ownerDemoId)![T.STAGES.findIndex((s) => s.id === demoStageId)];

    const sources = new Map((await tx.leadSource.findMany()).map((s) => [s.name, s.id]));
    const services = new Map((await tx.service.findMany()).map((s) => [s.name, s.id]));
    const reasons = new Map((await tx.lossReason.findMany()).map((s) => [s.name, s.id]));

    // Leads
    const leadId = new Map<string, string>();
    for (const l of T.LEADS) {
      const firstOwner = T.TRANSFERS.filter((t) => t.leadId === l.id).sort((a, b) => a.at.localeCompare(b.at))[0]?.fromUserId ?? l.ownerId;
      const closed = l.status !== "OPEN";
      const lead = await tx.lead.create({
        data: {
          fullName: l.fullName,
          company: l.company,
          phone: l.phone,
          whatsapp: l.whatsapp,
          email: l.email,
          segment: l.segment,
          city: l.city,
          state: l.state,
          notes: l.notes,
          valueCents: l.valueCents,
          status: l.status,
          sourceId: sources.get(l.source),
          serviceId: services.get(l.service),
          ownerId: uid(l.ownerId),
          stageId: stageId(l.ownerId, l.stageId),
          lossReasonId: l.lossReason ? reasons.get(l.lossReason) : null,
          closedAt: closed ? new Date(l.lastInteractionAt) : null,
          lastInteractionAt: new Date(l.lastInteractionAt),
          createdById: uid(firstOwner),
          createdAt: new Date(l.createdAt),
          isTestData: true,
        },
      });
      leadId.set(l.id, lead.id);

      // Histórico: usa o roteiro de teste quando existe; senão, gera criação + fechamento.
      const scripted = T.TIMELINE.filter((t) => t.leadId === l.id);
      const events = scripted.length
        ? scripted.map((t) => ({ type: TIMELINE_MAP[t.type], message: t.text, actorId: uid(t.actorId), createdAt: new Date(t.at) }))
        : [
            { type: "CRIADO" as const, message: `Lead criado (origem: ${l.source})`, actorId: uid(firstOwner), createdAt: new Date(l.createdAt) },
            ...(closed
              ? [{
                  type: (l.status === "WON" ? "GANHO" : "PERDIDO") as TimelineType,
                  message: l.status === "WON" ? "Venda concluída" : `Marcado como perdido · Motivo: ${l.lossReason}`,
                  actorId: uid(l.ownerId),
                  createdAt: new Date(l.lastInteractionAt),
                }]
              : []),
          ];
      await tx.timelineEvent.createMany({ data: events.map((e) => ({ ...e, leadId: lead.id })) });

      for (const n of scripted.filter((t) => t.type === "NOTA")) {
        await tx.note.create({ data: { leadId: lead.id, body: n.text, authorId: uid(n.actorId), createdAt: new Date(n.at) } });
      }
    }

    // Atividades
    await tx.activity.createMany({
      data: T.ACTIVITIES.map((a) => ({
        leadId: leadId.get(a.leadId)!,
        type: a.type as ActivityType,
        title: a.title,
        dueAt: new Date(a.dueAt),
        doneAt: a.doneAt ? new Date(a.doneAt) : null,
        assigneeId: uid(a.assigneeId),
        createdById: uid(a.assigneeId),
      })),
    });

    // Transferências
    await tx.leadTransfer.createMany({
      data: T.TRANSFERS.map((t) => ({
        leadId: leadId.get(t.leadId)!,
        fromUserId: uid(t.fromUserId),
        toUserId: uid(t.toUserId),
        byUserId: uid(t.byUserId),
        reason: t.reason,
        createdAt: new Date(t.at),
      })),
    });

    // Auditoria
    await tx.auditLog.createMany({
      data: T.AUDIT.map((a) => ({
        actorId: uid(a.actorId),
        action: a.action,
        entityType: a.entity.split(" · ")[0],
        summary: `${a.entity} — ${a.detail}`,
        createdAt: new Date(a.at),
      })),
    });
  });

  console.log("• Dados de teste criados (isTestData = true).");
}

async function main() {
  // WAL: leituras não bloqueiam escritas (melhor para vários usuários no mesmo arquivo local).
  await db.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
  await seedLists();
  console.log("• Listas padrão: motivos de perda, origens e serviços.");
  if (process.env.SEED_TEST_DATA !== "false") await seedTestData();

  const [users, leads, activities] = await Promise.all([db.user.count(), db.lead.count(), db.activity.count()]);
  console.log(`✔ Seed concluído — ${users} usuários, ${leads} leads, ${activities} atividades no banco.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
