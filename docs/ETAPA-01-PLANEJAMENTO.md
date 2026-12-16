# CRM OCDT — Etapa 1: Planejamento e estrutura

> Status: **aguardando aprovação** para iniciar a Etapa 2 (identidade visual).

## 1. Diagnóstico do ambiente (16/12/2026)

| Item | Resultado |
|---|---|
| Pasta do projeto | Repositório Git vazio (nenhum commit, nenhum arquivo) — nada a preservar |
| Node.js | v22.23.5 ✅ |
| npm | 10.9.9 ✅ (pnpm e yarn também disponíveis) |
| Git | 2.43.0 ✅ |
| Acesso ao registro npm | ✅ funcionando |
| Versões estáveis atuais | Next.js 16.5.2 · Tailwind CSS 4.3.5 · Prisma 7.10.1 (a 8.x ainda é RC — não usar) |

**Atenção:** este diagnóstico foi feito no ambiente em nuvem do Claude Code, e não no seu computador.
O código é versionado no GitHub (`teixeiraxavierandre-creator/CRM---admOCDT`). Para rodar localmente
você precisa apenas de **Node.js 20 ou superior** e **Git** instalados na sua máquina.

## 2. Stack definida

| Camada | Tecnologia | Motivo |
|---|---|---|
| Framework | Next.js 16 (App Router) + TypeScript estrito | Front e back no mesmo projeto, Server Actions, fácil de hospedar depois |
| UI | Tailwind CSS 4 + componentes próprios (base Radix UI) | Identidade própria OCDT, acessível, sem visual "de template" |
| Kanban | dnd-kit | Arrastar e soltar acessível (teclado e touch) |
| Gráficos | Recharts | Leve, bom para dashboards |
| Banco local | SQLite (arquivo `prisma/dev.db`) | Zero instalação, dados persistem entre sessões |
| ORM | Prisma 7 | Migrations versionadas; troca para PostgreSQL alterando o provider |
| Validação | Zod (mesmo schema no form e no servidor) | Validação real no backend |
| Senhas | Argon2id | Padrão atual de mercado para hash de senha |
| Sessões | Sessões próprias no banco + cookie httpOnly/secure/SameSite | Revogação imediata ao desativar usuário ou transferir lead |
| Testes | Vitest (regras e permissões) + Playwright (fluxos no navegador) | Prova automatizada de que vendedor não vê lead de outro |

## 3. Arquitetura de segurança (o ponto mais crítico)

A restrição "vendedor não vê leads de outro vendedor" **não fica na tela**: fica numa camada única de acesso a dados.

```
Página / Server Action
      │
      ▼
requireUser()            → valida sessão no banco (usuário ativo?)
      │
      ▼
policies/*.ts            → can(user, "lead:transfer", lead)  (RBAC)
      │
      ▼
repositories/*.ts        → toda consulta recebe scopeFor(user):
                             ADMIN    → sem filtro
                             GESTOR   → leads de vendedores com managerId = gestor
                             VENDEDOR → leads com ownerId = vendedor
      │
      ▼
Prisma / SQLite
```

Regras:
- Nenhum componente acessa o Prisma diretamente; só via `repositories`, que sempre aplicam o escopo.
- Lead fora do escopo retorna **404** (não 403), para não revelar que o ID existe.
- IDs não sequenciais (cuid), impedindo adivinhar URLs.
- Toda escrita grava `AuditLog` na **mesma transação** da alteração.
- Testes automatizados tentam acessar lead alheio por URL e por Server Action — precisam falhar.

## 4. Modelo de dados (rascunho)

```
User           id, name, email (único), passwordHash, role (ADMIN|GESTOR|VENDEDOR),
               jobTitle, managerId → User (gestor do vendedor), active, createdAt
Session        id (hash do token), userId, expiresAt, ip, userAgent
PipelineStage  id, name, order, type (OPEN|WON|LOST), color   ← etapas configuráveis
Lead           id, fullName, company, phone, whatsapp, email, segment, city, state,
               source, serviceInterest, valueCents, ownerId → User, stageId,
               status (OPEN|WON|LOST), lostReason, lastInteractionAt, notes,
               createdById, createdAt, updatedAt, deletedAt (exclusão lógica)
Activity       id, leadId, type (LIGAÇÃO|WHATSAPP|EMAIL|REUNIÃO|TAREFA), title,
               dueAt, doneAt, assigneeId → User, createdById
Note           id, leadId, body, authorId, createdAt
TimelineEvent  id, leadId, type (CRIADO|EDITADO|ETAPA|NOTA|ATIVIDADE|TRANSFERÊNCIA|GANHO|PERDIDO),
               payload (JSON antes/depois), actorId, createdAt
LeadTransfer   id, leadId, fromUserId, toUserId, byUserId, reason, createdAt
AuditLog       id, actorId, action, entity, entityId, diff (JSON), ip, createdAt
```

Decisões:
- Valores em **centavos (inteiro)** — sem erro de arredondamento em R$.
- "Próxima atividade" = primeira Activity aberta com menor `dueAt` (calculada, não digitada).
- Transferência = **um único UPDATE do `ownerId`** dentro de transação + reatribuição das atividades
  abertas + `LeadTransfer` + `TimelineEvent` + `AuditLog`. Nada é copiado, logo não há duplicidade;
  o vendedor anterior perde acesso na hora porque o escopo é recalculado a cada requisição.
- Na v1, **1 lead = 1 oportunidade**. Se no futuro um mesmo cliente tiver várias negociações,
  separamos em `Contact` + `Deal` (padrão do RD Station) sem perder dados.

## 5. Estrutura de pastas proposta

```
CRM---admOCDT/
├─ docs/                     planejamento, decisões, manual de uso
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                dados de TESTE (marcados como "[TESTE]")
├─ src/
│  ├─ app/
│  │  ├─ (auth)/login/
│  │  ├─ (app)/               área protegida (layout com menu lateral)
│  │  │  ├─ dashboard/
│  │  │  ├─ funil/            Kanban
│  │  │  ├─ leads/[id]/       ficha + linha do tempo
│  │  │  ├─ atividades/
│  │  │  ├─ equipe/           gestor/admin
│  │  │  ├─ usuarios/         admin
│  │  │  ├─ auditoria/        admin
│  │  │  └─ configuracoes/    admin
│  ├─ components/ui/         design system OCDT
│  ├─ components/<módulo>/
│  ├─ server/
│  │  ├─ auth/               sessão, hash, requireUser
│  │  ├─ policies/           RBAC
│  │  ├─ repositories/       acesso a dados com escopo
│  │  ├─ services/           regras de negócio (transferência, mudança de etapa)
│  │  └─ audit/
│  ├─ lib/                   db, validações Zod, formatação (R$, datas pt-BR)
│  └─ proxy.ts               bloqueio de rotas não autenticadas
├─ tests/unit/  tests/e2e/
├─ .env.example
└─ README.md                 como instalar e rodar
```

## 6. Roteiro das próximas etapas

| Etapa | Entrega validável |
|---|---|
| 2 Identidade visual | Paleta, tipografia, logo/marca no app, página de "design system" para aprovar |
| 3 Interface principal | Layout, menu lateral, telas navegáveis (sem dados reais ainda) |
| 4 Banco local | Schema Prisma, migrations, seed de teste |
| 5 Login | Login/logout, sessões, primeiro admin criado por comando |
| 6 Permissões | RBAC + escopo + testes de invasão por URL |
| 7 Leads | CRUD, ficha, linha do tempo, notas, atividades |
| 8 Kanban | Funil por vendedor, arrastar, ganho/perdido, filtros |
| 9 Transferência | Fluxo transacional + histórico |
| 10 Dashboards | Indicadores por perfil |
| 11 Auditoria | Tela de auditoria, rate limit no login, cabeçalhos de segurança |
| 12 Testes | Suíte completa unitária + E2E |
| 13 Pré-hospedagem | Guia de migração para PostgreSQL, variáveis de ambiente, checklist |

## 7. Riscos identificados

1. **SQLite é monousuário na prática** — ótimo para testes locais, mas para a equipe toda usar
   simultaneamente será necessário PostgreSQL (previsto na Etapa 13).
2. **Recuperação de senha** depende de envio de e-mail — fica desativada até haver SMTP; nesse meio-tempo
   o admin redefine a senha.
3. **Prisma 8 está em RC** — fixaremos a 7.x estável.
4. **Ambiente em nuvem x seu computador** — o desenvolvimento acontece aqui e é enviado ao GitHub;
   você roda localmente com `git pull` + `npm install` + `npm run dev`.

## 8. Decisões pendentes (preciso da sua resposta)

1. Cada vendedor tem **um único gestor**, ou um vendedor pode estar sob mais de um gestor?
2. O **vendedor pode excluir** leads próprios, ou só gestor/admin? (Sugestão: só admin, com exclusão lógica.)
3. As **etapas do funil** são iguais para toda a empresa (sugestão) ou cada vendedor personaliza as suas?
4. **Motivos de perda** padronizados (ex.: preço, sem resposta, concorrente, sem orçamento)? Sugestão: sim.
5. Lista inicial de **origens de lead** (Meta Ads, Google Ads, Indicação, Orgânico, WhatsApp, Evento…) e
   **serviços** da OCDT (Gestão de tráfego, Imersão em Tráfego Pago, Mentoria…)?
