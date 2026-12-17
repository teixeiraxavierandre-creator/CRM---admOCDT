# Etapa 7 — Gestão de leads

Status: **aguardando aprovação**

## O que mudou

Todas as telas deixaram de usar dados de demonstração no navegador. Agora elas leem **somente o banco**, e o servidor já entrega os dados filtrados pelo perfil de quem está logado (`src/server/data/workspace.ts`).

| Função | Onde | Quem pode |
|---|---|---|
| Cadastrar lead (nome, empresa, WhatsApp, telefone, e-mail, segmento, cidade/UF, origem, serviço, valor, observações) | botão **Novo lead** (topo, Leads, Funil) | todos. O vendedor cadastra sempre para si; o gestor e o admin escolhem o vendedor |
| Editar lead | ficha do lead → **Editar** | quem enxerga o lead |
| Anotações | ficha → campo de anotação | quem enxerga o lead |
| Agendar atividade (ligação, WhatsApp, e-mail, reunião, tarefa; data e hora de Brasília) | ficha, ou **Atividades → Nova atividade** | quem enxerga o lead; o responsável é sempre o dono do lead |
| Concluir/reabrir atividade | caixinha na ficha e em Atividades | quem enxerga o lead |
| Excluir lead (exclusão lógica: some das telas, fica no banco) | ficha → lixeira | **somente Admin** |
| Origens, serviços e motivos de perda: adicionar, renomear, desativar/reativar | Configurações | **somente Admin** |
| Auditoria real (quem, o quê, quando, IP) | Auditoria | somente Admin |
| Histórico de transferências real | Transferências | Admin e Gestor (da equipe) |

Toda gravação acontece **numa transação só**: dado + linha do tempo do lead + auditoria com o autor.

Itens de lista desativados deixam de aparecer para leads novos, mas continuam valendo nos leads que já os usam.

Os dados de demonstração foram movidos para `prisma/test-data.ts`. Eles são usados só pelo seed e ficam marcados como teste no banco.

## Fica para as próximas etapas

- **Etapa 8:** mudar a etapa do lead, arrastar no Kanban, marcar Ganho/Perdido (com motivo) e editar o funil. Esses botões existem e avisam que a função chega na Etapa 8.
- **Etapa 9:** transferir um lead.

## Como testar

```bash
npm run dev
```

1. Entre como `ana@teste.ocdt` (senha `TesteOCDT2026`).
2. Clique em **Novo lead**, salve, edite, escreva uma anotação, agende uma atividade e conclua.
3. Feche o servidor, abra de novo: tudo continua lá.
4. Entre como `bruno@teste.ocdt` e procure o lead da Ana: ele não aparece, nem pela URL.
5. Entre como `juliana@teste.ocdt` (gestora): **Novo lead** exige escolher o vendedor da equipe.
6. Entre como `marcos@teste.ocdt` (admin): edite as listas em Configurações, exclua um lead e confira a Auditoria.

## Resultados

- `npm test`: **81/81** (20 testes novos em `tests/leads/leads.test.ts`).
- Lint, typecheck e build: OK.
- Teste no navegador (banco novo, servidor de produção): **28/28**, 0 erros no console.
- Persistência após reiniciar o servidor: 4/4.
- Telas: `docs/etapa-07/`.
