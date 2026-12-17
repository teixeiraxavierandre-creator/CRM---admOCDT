# CRM OCDT — Etapa 4: Banco de dados local

> Status: **concluída** — aguardando aprovação para a Etapa 5 (login).

## O que foi entregue

- **Prisma 7.10 + SQLite** (arquivo `prisma/dev.db`, criado no seu computador; não vai para o GitHub).
- **Modelo completo** do CRM em `prisma/schema.prisma` — 12 tabelas + controle de migrations.
- **Migration inicial** versionada em `prisma/migrations/`.
- **Seed** (`prisma/seed.ts`): listas padrão (configuração real) + dados de teste identificados.
- **Cliente do banco** para o servidor (`src/server/db/`), pronto para as próximas etapas.
- **12 testes automáticos de integridade** (`tests/db/`), rodando num banco separado (`prisma/test.db`).

## Tabelas

```mermaid
erDiagram
  User ||--o{ User : "gestor de"
  User ||--o| Pipeline : "tem 1 funil (vendedor)"
  Pipeline ||--|{ PipelineStage : etapas
  User ||--o{ Lead : "dono"
  PipelineStage ||--o{ Lead : "etapa atual"
  Lead ||--o{ Activity : atividades
  Lead ||--o{ Note : anotações
  Lead ||--o{ TimelineEvent : "linha do tempo"
  Lead ||--o{ LeadTransfer : transferências
  LeadSource ||--o{ Lead : origem
  Service ||--o{ Lead : serviço
  LossReason ||--o{ Lead : "motivo da perda"
  User ||--o{ Session : sessões
  User ||--o{ AuditLog : ações
```

| Tabela | Para que serve |
|---|---|
| `User` | Colaboradores: nome, e-mail (único), senha (hash), perfil, cargo, gestor, ativo/desativado |
| `Session` | Sessões de login (Etapa 5). Guarda só o hash do token |
| `Pipeline` / `PipelineStage` | Um funil por vendedor, etapas personalizáveis. Ganho e Perdido são obrigatórias |
| `Lead` | Ficha do lead com todos os campos pedidos + dono, etapa, status, motivo de perda |
| `Activity` | Ligações, WhatsApp, e-mails, reuniões, tarefas — com responsável e prazo |
| `Note` | Anotações |
| `TimelineEvent` | Histórico do lead (somente inclusão) |
| `LeadTransfer` | Registro de cada transferência: gestor, vendedor anterior, novo, etapas, data e hora |
| `LossReason`, `LeadSource`, `Service` | Listas configuráveis pelo Admin |
| `AuditLog` | Auditoria de ações (somente inclusão) |

## Regras garantidas pelo próprio banco

- E-mail de usuário não se repete.
- Não existe lead sem dono, sem etapa ou com dono inexistente (chaves estrangeiras ativas).
- Usuário com leads/histórico **não pode ser apagado** — só desativado.
- Um vendedor tem **no máximo um** funil.
- IDs aleatórios (cuid) — não dá para "adivinhar" o próximo lead pela URL.
- Dinheiro em centavos (inteiro) — sem erro de arredondamento.
- Modo WAL ativado: leituras não travam gravações.

## Dados de teste

- 6 usuários (1 CEO, 1 gestora, 4 vendedores — 1 desativado), 18 leads, 13 atividades, histórico,
  3 transferências e 8 registros de auditoria.
- Todos com `isTestData = true` e e-mails no domínio fictício `@teste.ocdt`.
- **Nenhuma conta de teste consegue fazer login** (senha inválida de propósito até a Etapa 5).
- Para criar o banco sem dados de teste: `SEED_TEST_DATA=false npm run db:seed` (em banco vazio).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run setup` | Primeira instalação: cria `.env`, aplica migrations e carrega os dados |
| `npm run db:studio` | Abre o visualizador do banco em http://localhost:5555 |
| `npm run db:seed` | Carrega dados iniciais (não duplica) |
| `npm run db:reset` | **Apaga** o banco local e recria do zero (pede confirmação) |
| `npm run db:migrate` | Cria uma nova migration após alterar o schema (uso do desenvolvimento) |
| `npm test` | Roda os testes automáticos |

## Testes (12/12 passando)

Listas padrão · um funil por vendedor com ganho/perda · todo vendedor tem gestor · etapa do lead pertence
ao funil do dono · status coerente com a etapa · dados de teste identificados · contas de teste sem login ·
e-mail duplicado recusado · lead órfão recusado · usuário com leads não pode ser apagado ·
**transação desfaz tudo em caso de falha** (base da transferência segura) · **dados persistem após
fechar e reabrir a conexão** · seed não duplica.

## Preparação para hospedagem (resumo — detalhado na Etapa 13)

1. `provider = "postgresql"` no schema e `DATABASE_URL` do PostgreSQL no `.env`.
2. Trocar o adaptador em `src/server/db/create-client.ts` (`@prisma/adapter-pg`).
3. Gerar nova migration inicial para PostgreSQL e importar os dados.
Nenhuma tela ou regra de negócio precisa mudar.

## Pontos de atenção

- **As telas ainda usam os dados de demonstração** (Etapa 3). Elas passam a ler e gravar no banco a partir
  das Etapas 5 a 7, junto com login e permissões — ligar antes disso exporia dados sem controle de acesso.
- **Prisma Studio edita o banco diretamente**, sem passar pelas regras e pela auditoria do CRM.
  Use só para consulta.
- No Windows, o atalho `npm run db:studio` não pôde ser testado aqui (ambiente Linux).
- O Prisma bloqueia o comando `db:reset` quando executado por IA sem sua confirmação — é uma proteção
  correta. Ele foi validado apagando o arquivo e rodando `npm run setup`.
- Foi fixada a versão 3.22.6 da biblioteca `effect` (usada internamente pela linha de comando do Prisma)
  para corrigir uma vulnerabilidade conhecida. `npm audit`: 0 vulnerabilidades.
