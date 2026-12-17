-- Etapa 8 — regras do funil garantidas pelo próprio banco (valem mesmo fora da aplicação).

-- 1. O status do lead acompanha o tipo da etapa (aberta / venda concluída / perdido).
CREATE TRIGGER "lead_status_matches_stage_insert" BEFORE INSERT ON "Lead"
WHEN NEW."status" IS NOT (SELECT "type" FROM "PipelineStage" WHERE "id" = NEW."stageId")
BEGIN SELECT RAISE(ABORT, 'OCDT: o status do lead precisa corresponder à etapa'); END;

CREATE TRIGGER "lead_status_matches_stage_update" BEFORE UPDATE OF "stageId", "status" ON "Lead"
WHEN NEW."status" IS NOT (SELECT "type" FROM "PipelineStage" WHERE "id" = NEW."stageId")
BEGIN SELECT RAISE(ABORT, 'OCDT: o status do lead precisa corresponder à etapa'); END;

-- 2. Lead perdido sempre tem motivo de perda padronizado.
CREATE TRIGGER "lost_lead_needs_reason_insert" BEFORE INSERT ON "Lead"
WHEN NEW."status" = 'LOST' AND NEW."lossReasonId" IS NULL
BEGIN SELECT RAISE(ABORT, 'OCDT: lead perdido precisa de um motivo de perda'); END;

CREATE TRIGGER "lost_lead_needs_reason_update" BEFORE UPDATE OF "status", "lossReasonId" ON "Lead"
WHEN NEW."status" = 'LOST' AND NEW."lossReasonId" IS NULL
BEGIN SELECT RAISE(ABORT, 'OCDT: lead perdido precisa de um motivo de perda'); END;

-- 3. Lead não entra em etapa removida.
CREATE TRIGGER "lead_stage_not_archived" BEFORE UPDATE OF "stageId" ON "Lead"
WHEN (SELECT "archivedAt" FROM "PipelineStage" WHERE "id" = NEW."stageId") IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'OCDT: esta etapa foi removida do funil'); END;

-- 4. Etapa com leads não pode ser removida.
CREATE TRIGGER "stage_with_leads_not_archived" BEFORE UPDATE OF "archivedAt" ON "PipelineStage"
WHEN NEW."archivedAt" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "Lead" WHERE "stageId" = NEW."id" AND "deletedAt" IS NULL)
BEGIN SELECT RAISE(ABORT, 'OCDT: mova os leads antes de remover a etapa'); END;

-- 5. "Venda concluída" e "Perdido" são fixas: não são removidas nem mudam de tipo.
CREATE TRIGGER "closing_stages_are_fixed" BEFORE UPDATE OF "archivedAt", "type" ON "PipelineStage"
WHEN OLD."type" <> 'OPEN' AND (NEW."archivedAt" IS NOT NULL OR NEW."type" <> OLD."type")
BEGIN SELECT RAISE(ABORT, 'OCDT: as etapas finais do funil são fixas'); END;

CREATE TRIGGER "open_stage_stays_open" BEFORE UPDATE OF "type" ON "PipelineStage"
WHEN OLD."type" = 'OPEN' AND NEW."type" <> 'OPEN'
BEGIN SELECT RAISE(ABORT, 'OCDT: as etapas finais do funil são fixas'); END;

CREATE TRIGGER "stage_no_delete" BEFORE DELETE ON "PipelineStage"
WHEN EXISTS (SELECT 1 FROM "Lead" WHERE "stageId" = OLD."id")
BEGIN SELECT RAISE(ABORT, 'OCDT: etapa com leads não pode ser apagada'); END;
