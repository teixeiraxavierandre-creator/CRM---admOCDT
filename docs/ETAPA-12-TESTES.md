# Etapa 12 — Testes completos

Status: **aguardando aprovação**

## O que foi feito

A Etapa 12 criou uma bateria de testes **permanente e versionada**. Ela roda com um comando e continua valendo em cada mudança futura, não só nesta entrega.

| Camada | Ferramenta | Quantidade | Comando |
|---|---|---:|---|
| Unitários e integração (regras, permissões, banco) | Vitest | 141 testes | `npm test` |
| Ponta a ponta no navegador real, por perfil | Playwright + axe | 77 testes | `npm run test:e2e` |
| Carga (milhares de leads de TESTE) | Script próprio | 15 medições por execução | `npm run test:carga` |
| Tudo de uma vez | — | — | `npm run test:tudo` |

Todos os testes usam **bancos separados**: `prisma/test.db`, `prisma/e2e.db` e `prisma/carga.db`. Nenhum deles toca no `prisma/dev.db`. Os dados usados são marcados como **TESTE**: contas `@teste.ocdt`, empresas com "(TESTE E2E)" ou "(TESTE CARGA)" e `isTestData = true`.

## O que os testes de ponta a ponta verificam (`e2e/`)

| Arquivo | Cobre |
|---|---|
| `01-paginas` | Todas as páginas de cada perfil (admin, gestora, 3 vendedores, login, 404). Cada uma é checada assim: sem erro no console; sem "undefined/NaN/Invalid Date"; um único título principal; **acessibilidade WCAG 2.1 AA** (axe, sem falhas sérias ou críticas); todos os links internos respondem; **sem rolagem lateral no celular (390 px)**. Também confere as páginas proibidas de cada perfil e o menu de cada perfil. |
| `02-dashboard` | Números exatos dos indicadores por perfil e filtros. A vendedora não vê dados de outros nem forçando `?vendedor=` na URL. |
| `03-seguranca` | Cabeçalhos de segurança. Bloqueio sem login. Vendedora sem acesso a lead de outro vendedor por lista, busca, URL ou HTML. Exportação bloqueada (403). **Requisição forjada** (ação de servidor de admin repetida com o cookie da vendedora) recusada. Tentativas negadas aparecem na auditoria com o autor. |
| `04-login` | Mensagem genérica de erro. Retorno à página pedida. Sair invalida o cookie. Bloqueio após 5 erros. Link externo em `next` ignorado. |
| `05-usuarios` | O admin cria um vendedor (com validações). O vendedor é obrigado a trocar a senha no 1º acesso e vê um funil vazio. A gestora o vê na equipe. Edição e desativação: a sessão cai na hora e o login é recusado. Tudo fica na auditoria. O admin não rebaixa nem desativa a si mesmo. |
| `06-leads` | Criar, validar, editar, anotar, agendar e concluir atividade, com os dados conferidos depois de recarregar. Outro vendedor não encontra o lead. A gestora não exclui; o admin exclui. Filtros da lista. |
| `07-funil` | Arrastar com o mouse e **pelo teclado**. "Perdido" exige motivo; cancelar não move. Ganho e reabrir. Personalizar etapas: adicionar, ordenar, nome duplicado recusado. A gestora move cards da equipe e o admin renomeia etapas de um vendedor. |
| `08-transferencias` | A gestora cria um lead para a Ana e o transfere para o Bruno: a Ana perde o acesso, e o Bruno recebe as anotações e o histórico. Transferência em lote. O vendedor não transfere. |
| `09-configuracoes` | O admin cria e desativa uma origem, e a origem desativada some do formulário. O vendedor não vê as listas e a gestora tem acesso restrito. |
| `10-auditoria` | Edição com antes → depois, IP e navegador. Filtros. Exportação CSV (que também fica registrada). Só o admin acessa. |
| `11-persistencia` | Grava dados, sobe um **segundo servidor (processo novo)** no mesmo banco e confere que os dados **e a sessão** continuam lá ("fechar e abrir o sistema"). |

## Resultados

- **Vitest:** 141/141 aprovados (3 execuções seguidas, sem instabilidade).
- **Playwright:** 77/77 aprovados em 2,9 min.

![Relatório Playwright](etapa-12/relatorio-e2e.png)

- **Cobertura dos testes unitários no backend** (`src/server` e `src/lib`): 77% das linhas e 69% dos desvios. As telas são cobertas pelos testes de ponta a ponta.
- **Lint, TypeScript e `npm audit`:** sem erros e sem vulnerabilidades.

### Teste de carga

O teste usa milhares de leads de TESTE divididos entre 3 vendedores, com atividades. Os tempos foram medidos nesta máquina, em build de produção. Tabelas completas: [1.500 leads](etapa-12/carga-1500-leads.md) e [6.000 leads](etapa-12/carga-6000-leads.md).

| Página (perfil admin) | 1.500 leads | 6.000 leads |
|---|---|---|
| Dashboard, tempo para abrir no navegador | 1,2 s | 2,1 s |
| Leads | 1,0 s | 1,6 s |
| Funil (todos os vendedores) | 1,2 s | 4,2 s |
| Funil (vendedora, só os dela) | 1,3 s | 1,3 s |

Mesmo com volume, **nenhum lead de outro vendedor chegou à vendedora** (o teste verifica isso automaticamente).

## Problemas reais encontrados e corrigidos nesta etapa

1. **Formulário de usuário podia criar um ADMIN por engano (grave).**
   - O que acontecia: depois de um erro de validação, o React limpava o formulário. O campo "Perfil" voltava a mostrar "Administrador" e o gestor voltava ao primeiro da lista. Ao reenviar, o usuário era criado como admin.
   - Correção: `src/lib/submit-keeping-values.ts`, aplicado aos formulários de usuário, lead, transferência e atividade.
2. **Ficha do lead quebrava no celular.** Os botões de etapa estouravam 324 px para o lado. Agora ficam em grade de 2 colunas no celular.

   ![Ficha no celular](etapa-12/ficha-lead-celular.png)
3. **Contraste insuficiente (acessibilidade):**
   - cores dos avatares;
   - texto secundário;
   - texto vermelho sobre fundo vermelho claro.

   Os três foram ajustados para WCAG AA.
4. **Funil pelo teclado:** o cartão era um link com outro controle dentro dele. Agora há uma alça própria (⋮⋮) "Mover <lead>", acessível por teclado e leitor de tela.
5. **Página "Lead não encontrado" sem título principal:** agora tem título principal (h1).
6. **Configuração de testes:** o Vitest tentava rodar os arquivos do Playwright. Agora cada ferramenta tem a sua pasta.

## Limites conhecidos

- **Volume alto:** hoje cada página carrega todos os leads que o perfil pode ver. Até alguns milhares de leads o sistema responde bem. Acima de ~5.000 leads, o funil do admin e da gestora fica lento (cerca de 4 s, 18 MB). **Recomendação:** antes de passar desse volume, carregar leads por página no servidor (paginação e funil com "carregar mais"). Isso não afeta a segurança, porque o filtro por perfil é feito no servidor.
- **Lead inexistente ou fora do alcance:** a tela correta aparece, mas o código HTTP é 200 e não 404. É um efeito do carregamento progressivo do Next.js e não expõe nenhum dado (o teste confere o HTML).
- Os testes de navegador rodam no Chromium. Firefox e Safari não foram testados automaticamente.

## Como rodar

```bash
npm test               # unitários (rápido)
npm run test:e2e       # build + navegador (≈ 3–5 min)
npm run test:carga     # carga, 6.000 leads (CARGA_LEADS=1500 para outro volume); precisa de build
npm run test:tudo      # tudo
```

O relatório visual do Playwright fica em `e2e-report/index.html`. Para abri-lo, use `npx playwright show-report e2e-report`.
