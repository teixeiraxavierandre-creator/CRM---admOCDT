-- Etapa 9 — transferência garantida pelo próprio banco.

-- 1. Troca de dono só com registro de transferência: o registro mais recente do lead
--    precisa ser exatamente "do dono atual → para o novo dono" (gravado na mesma transação).
CREATE TRIGGER "lead_owner_change_needs_transfer" BEFORE UPDATE OF "ownerId" ON "Lead"
WHEN OLD."ownerId" <> NEW."ownerId" AND NOT EXISTS (
  SELECT 1 FROM (
    SELECT "fromUserId", "toUserId" FROM "LeadTransfer" WHERE "leadId" = NEW."id" ORDER BY "rowid" DESC LIMIT 1
  ) t WHERE t."fromUserId" = OLD."ownerId" AND t."toUserId" = NEW."ownerId"
)
BEGIN SELECT RAISE(ABORT, 'OCDT: troca de dono só por transferência registrada'); END;

-- 2. Tarefas em aberto acompanham o lead (rede de segurança: o sistema já as reatribui antes).
CREATE TRIGGER "lead_owner_change_moves_open_tasks" AFTER UPDATE OF "ownerId" ON "Lead"
WHEN OLD."ownerId" <> NEW."ownerId"
BEGIN
  UPDATE "Activity" SET "assigneeId" = NEW."ownerId"
  WHERE "leadId" = NEW."id" AND "doneAt" IS NULL AND "assigneeId" <> NEW."ownerId";
END;

-- 3. Registro de transferência não pode ser apagado (o de alteração já existe).
CREATE TRIGGER "transfer_no_delete" BEFORE DELETE ON "LeadTransfer"
WHEN EXISTS (SELECT 1 FROM "Lead" WHERE "id" = OLD."leadId")
BEGIN SELECT RAISE(ABORT, 'OCDT: o registro de transferência não pode ser apagado'); END;
