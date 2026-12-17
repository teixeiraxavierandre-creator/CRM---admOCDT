-- Etapa 6 — travas no próprio banco de dados.
-- Valem para QUALQUER programa que grave no banco (o CRM, scripts, o Prisma Studio):
-- mesmo que alguém pule as regras do sistema, o banco recusa o dado inconsistente.

-- 1. Lead só pode pertencer a um VENDEDOR.
CREATE TRIGGER "lead_owner_is_seller_insert" BEFORE INSERT ON "Lead"
WHEN (SELECT "role" FROM "User" WHERE "id" = NEW."ownerId") IS NOT 'VENDEDOR'
BEGIN SELECT RAISE(ABORT, 'OCDT: o dono do lead precisa ser um vendedor'); END;

CREATE TRIGGER "lead_owner_is_seller_update" BEFORE UPDATE OF "ownerId" ON "Lead"
WHEN (SELECT "role" FROM "User" WHERE "id" = NEW."ownerId") IS NOT 'VENDEDOR'
BEGIN SELECT RAISE(ABORT, 'OCDT: o dono do lead precisa ser um vendedor'); END;

-- 2. A etapa do lead precisa ser do funil do DONO do lead
--    (impede um lead "aparecer" no funil de outro vendedor).
CREATE TRIGGER "lead_stage_in_owner_pipeline_insert" BEFORE INSERT ON "Lead"
WHEN NOT EXISTS (
  SELECT 1 FROM "PipelineStage" s JOIN "Pipeline" p ON p."id" = s."pipelineId"
  WHERE s."id" = NEW."stageId" AND p."ownerId" = NEW."ownerId"
)
BEGIN SELECT RAISE(ABORT, 'OCDT: a etapa precisa ser do funil do dono do lead'); END;

CREATE TRIGGER "lead_stage_in_owner_pipeline_update" BEFORE UPDATE OF "stageId", "ownerId" ON "Lead"
WHEN NOT EXISTS (
  SELECT 1 FROM "PipelineStage" s JOIN "Pipeline" p ON p."id" = s."pipelineId"
  WHERE s."id" = NEW."stageId" AND p."ownerId" = NEW."ownerId"
)
BEGIN SELECT RAISE(ABORT, 'OCDT: a etapa precisa ser do funil do dono do lead'); END;

-- 3. Funil só pode pertencer a um VENDEDOR.
CREATE TRIGGER "pipeline_owner_is_seller" BEFORE INSERT ON "Pipeline"
WHEN (SELECT "role" FROM "User" WHERE "id" = NEW."ownerId") IS NOT 'VENDEDOR'
BEGIN SELECT RAISE(ABORT, 'OCDT: o funil precisa pertencer a um vendedor'); END;

-- 4. Vendedor com leads não muda de perfil (os leads ficariam sem dono válido).
CREATE TRIGGER "seller_with_leads_keeps_role" BEFORE UPDATE OF "role" ON "User"
WHEN OLD."role" = 'VENDEDOR' AND NEW."role" <> 'VENDEDOR'
  AND EXISTS (SELECT 1 FROM "Lead" WHERE "ownerId" = OLD."id" AND "deletedAt" IS NULL)
BEGIN SELECT RAISE(ABORT, 'OCDT: transfira os leads antes de mudar o perfil do vendedor'); END;

-- 5. Atividade em aberto é sempre do dono atual do lead
--    (na transferência as tarefas pendentes vão junto com o lead).
CREATE TRIGGER "activity_assignee_is_owner_insert" BEFORE INSERT ON "Activity"
WHEN NEW."doneAt" IS NULL AND NEW."assigneeId" IS NOT (SELECT "ownerId" FROM "Lead" WHERE "id" = NEW."leadId")
BEGIN SELECT RAISE(ABORT, 'OCDT: a tarefa precisa ser do dono do lead'); END;

-- 6. Histórico de auditoria é só de inclusão: ninguém altera nem apaga registros.
CREATE TRIGGER "audit_log_no_update" BEFORE UPDATE ON "AuditLog"
BEGIN SELECT RAISE(ABORT, 'OCDT: o histórico de auditoria não pode ser alterado'); END;

CREATE TRIGGER "audit_log_no_delete" BEFORE DELETE ON "AuditLog"
BEGIN SELECT RAISE(ABORT, 'OCDT: o histórico de auditoria não pode ser apagado'); END;

-- 7. Linha do tempo e transferências também são só de inclusão (exceto se o lead inteiro for apagado em cascata).
CREATE TRIGGER "timeline_no_update" BEFORE UPDATE ON "TimelineEvent"
BEGIN SELECT RAISE(ABORT, 'OCDT: a linha do tempo não pode ser alterada'); END;

CREATE TRIGGER "transfer_no_update" BEFORE UPDATE ON "LeadTransfer"
BEGIN SELECT RAISE(ABORT, 'OCDT: o registro de transferência não pode ser alterado'); END;
