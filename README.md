# CRM OCDT — O Cara do Tráfego

CRM próprio da OCDT (Next.js + TypeScript + Tailwind + Prisma + SQLite), desenvolvido por etapas.

## Rodar localmente

Requisitos: Node.js 20+ e Git.

```bash
npm install
npm run setup              # só na primeira vez: cria o .env e o banco local com dados iniciais
npm run user:create-admin  # só na primeira vez: cria o SEU acesso de administrador
npm run dev
```

Acesse http://localhost:3000 e entre com o e-mail e a senha que você definiu.
Contas de teste (`@teste.ocdt`, senha `TesteOCDT2026`) existem só para conferir os perfis — veja a [Etapa 5](docs/ETAPA-05-LOGIN.md).

## Documentação por etapa

- [Etapa 1 — Planejamento](docs/ETAPA-01-PLANEJAMENTO.md)
- [Etapa 2 — Identidade visual](docs/ETAPA-02-IDENTIDADE-VISUAL.md) — aprovada
- [Etapa 3 — Interface principal](docs/ETAPA-03-INTERFACE.md) — aprovada
- [Etapa 4 — Banco de dados local](docs/ETAPA-04-BANCO-DE-DADOS.md) — aprovada
- [Etapa 5 — Login e usuários](docs/ETAPA-05-LOGIN.md) — aprovada
- [Etapa 6 — Hierarquia e permissões](docs/ETAPA-06-PERMISSOES.md) — aprovada
- [Etapa 7 — Gestão de leads](docs/ETAPA-07-LEADS.md) — aprovada
- [Etapa 8 — Funis Kanban](docs/ETAPA-08-KANBAN.md) — aprovada
- [Etapa 9 — Transferência de leads](docs/ETAPA-09-TRANSFERENCIA.md) — aprovada
- [Etapa 10 — Dashboards](docs/ETAPA-10-DASHBOARD.md) — aprovada
- [Etapa 11 — Auditoria e segurança](docs/ETAPA-11-SEGURANCA.md) — aprovada
- [Etapa 12 — Testes completos](docs/ETAPA-12-TESTES.md) — aguardando aprovação

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run lint` | Verificação de código |
| `npm run typecheck` | Verificação de tipos TypeScript |
| `npm run setup` | Prepara banco local (primeira vez) |
| `npm run user:create-admin` | Cria um administrador real pelo terminal |
| `npm run db:studio` | Visualizador do banco (http://localhost:5555) |
| `npm run db:seed` | Carrega dados iniciais |
| `npm run db:reset` | Apaga e recria o banco local |
| `npm test` | Testes automáticos (unitários e de integração, 141) |
| `npm run test:e2e` | Build + testes de ponta a ponta no navegador (77) |
| `npm run test:carga` | Teste de carga com milhares de leads de TESTE (banco separado) |
| `npm run test:cobertura` | Testes unitários com relatório de cobertura |
| `npm run test:tudo` | Lint + tipos + unitários + ponta a ponta |
