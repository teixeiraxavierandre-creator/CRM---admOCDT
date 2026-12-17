# CRM OCDT — O Cara do Tráfego

CRM próprio da OCDT (Next.js + TypeScript + Tailwind + Prisma + SQLite), desenvolvido por etapas.

## Rodar localmente

Requisitos: Node.js 20+ e Git.

```bash
npm install
npm run setup   # só na primeira vez: cria o .env e o banco local com dados iniciais
npm run dev
```

Acesse http://localhost:3000 (abre o dashboard em modo demonstração).

## Documentação por etapa

- [Etapa 1 — Planejamento](docs/ETAPA-01-PLANEJAMENTO.md)
- [Etapa 2 — Identidade visual](docs/ETAPA-02-IDENTIDADE-VISUAL.md) — aprovada
- [Etapa 3 — Interface principal](docs/ETAPA-03-INTERFACE.md) — aprovada
- [Etapa 4 — Banco de dados local](docs/ETAPA-04-BANCO-DE-DADOS.md) — aguardando aprovação

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run lint` | Verificação de código |
| `npm run typecheck` | Verificação de tipos TypeScript |
| `npm run setup` | Prepara banco local (primeira vez) |
| `npm run db:studio` | Visualizador do banco (http://localhost:5555) |
| `npm run db:seed` | Carrega dados iniciais |
| `npm run db:reset` | Apaga e recria o banco local |
| `npm test` | Testes automáticos |
