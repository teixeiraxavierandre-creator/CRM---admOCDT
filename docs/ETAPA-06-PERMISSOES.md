# Etapa 6 — Hierarquia e permissões

Status: **aguardando aprovação**

## 1. O que foi construído

A regra "cada um só vê o que é seu" agora é aplicada em **quatro camadas**, de fora para dentro:

```
Tela (menu)            → esconde o que o perfil não usa (conveniência, não segurança)
Página no servidor     → sem permissão, o conteúdo nem é gerado
Camada de dados        → toda consulta recebe o escopo do usuário (porta única)
Banco de dados         → travas (triggers) recusam dado inconsistente, venha de onde vier
```

### Matriz de permissões (fonte única)
Arquivo `src/server/permissions/policy.ts`. O menu, as páginas, as ações e os testes leem a mesma tabela.

| Permissão | Admin | Gestor | Vendedor |
|---|:-:|:-:|:-:|
| Ver / criar / editar / mover leads (dentro do escopo) | ✔ | ✔ | ✔ |
| Excluir lead | ✔ | — | — |
| Transferir lead | ✔ | ✔ | — |
| Personalizar funil | ✔ | — | ✔ (só o próprio) |
| Ver equipe, transferências e painel da equipe | ✔ | ✔ | — |
| Gerenciar usuários | ✔ | — | — |
| Auditoria | ✔ | — | — |
| Listas (motivos de perda, origens, serviços) | ✔ | — | — |

### Escopo (sobre quais dados)
| Perfil | Vê |
|---|---|
| Admin | Todos os leads, funis, vendedores e transferências |
| Gestor | Somente os vendedores que estão sob a gestão dele, e os leads/funis/atividades deles |
| Vendedor | Somente os próprios leads, funil e atividades |

Leads excluídos (exclusão lógica) somem para todos, inclusive para o dono.

### Porta única de acesso aos dados
`src/server/data/access.ts` é o único lugar que lê leads, atividades, notas, linha do tempo e transferências. Cada função recebe o usuário e aplica o escopo **antes** de qualquer filtro. Por isso:
- filtro manipulado não fura o escopo: um vendedor pedindo `ownerId` de outro recebe lista vazia;
- lead de outra pessoa responde **"não encontrado"**, exatamente igual a um ID que não existe (não revela que o lead existe);
- toda gravação futura (Etapas 7 a 9) passa por `assertLeadAccess` / `assertSellerAccess` / `assertPipelineEditable`.

Um teste automático lê o código-fonte e **falha se alguém consultar essas tabelas fora da porta única**.

### Travas no banco de dados
Migration `20261217180000_db_guards`. Valem para qualquer programa que grave no banco (o CRM, scripts, Prisma Studio):

1. Lead só pode pertencer a um vendedor.
2. A etapa do lead tem de ser do funil **do dono** do lead: um lead não "aparece" no funil de outro vendedor nem se alguém editar o banco direto.
3. Funil só pertence a vendedor.
4. Vendedor com leads não muda de perfil (transferir antes).
5. Tarefa em aberto é sempre do dono do lead (na transferência, as tarefas vão junto).
6. Auditoria, linha do tempo e registros de transferência **não podem ser alterados nem apagados**.

### Páginas protegidas no servidor
Equipe, Transferências, Usuários, Auditoria e Configurações conferem a permissão no servidor. Ficha do lead confere o escopo no banco e responde "Lead não encontrado". As telas de demonstração (painel, funil, leads, atividades) passam a mostrar somente os leads dos vendedores que **o servidor** liberou para o usuário.

### Correções encontradas pelos testes
- **Bug de escopo:** na checagem "este vendedor está no meu alcance?", o filtro de escopo sobrescrevia o ID pedido. Um vendedor seria aceito ao pedir outro vendedor. Corrigido antes de qualquer tela usar a função, e coberto por teste.
- **Vazamento pelo título da aba:** o título da página do lead mostrava o nome da empresa mesmo quando o acesso era negado. Agora o título é genérico.
- Página 404 em português (antes aparecia a padrão, em inglês).

## 2. Como testar

```bash
git pull
npm install
npm run setup     # aplica a nova migration com as travas
npm run dev
```

Com as contas de teste (senha `TesteOCDT2026`):

1. Entre como **ana@teste.ocdt** (vendedora). Em Meus leads aparecem só os 6 dela.
2. Abra http://localhost:3000/leads/l07 (lead do Bruno) → "Lead não encontrado". Abra `/leads/l01` (dela) → abre.
3. Busque "Cantina" (lead do Bruno) na barra de busca → nada.
4. Abra `/equipe`, `/usuarios`, `/auditoria`, `/transferencias` → "Acesso restrito".
5. Entre como **juliana@teste.ocdt** (gestora): vê leads da Ana, do Bruno e da Camila; acessa Equipe; Usuários, Auditoria e Configurações ficam restritos.
6. Entre como **marcos@teste.ocdt** (admin): vê tudo.
7. Opcional: `npm run db:studio`, tente mudar a etapa de um lead para uma etapa do funil de outro vendedor → o banco recusa.

## 3. Resultados

- **Testes automáticos:** `npm test` → **61/61 aprovados** (25 novos: matriz de permissões, escopo de vendedor/gestor/admin, segunda equipe isolada, filtros manipulados, leads excluídos, 8 travas do banco e a porta única).
- **Invasão no navegador e por requisição (Playwright, servidor de produção): 22/22 aprovados, 0 erros**, incluindo:
  - vendedora abrindo lead alheio pela URL → não encontrado, e o HTML devolvido não contém o nome do lead;
  - vendedora buscando lead alheio pelo nome → nada;
  - a requisição "criar usuário" foi capturada da sessão do admin, alterada para criar um **administrador** e reenviada com o cookie da vendedora → recusada ("Somente o administrador..."); sem login → redirecionada ao login; nenhum usuário invasor criado.
- Regressão da Etapa 5 (27 cenários): aprovada.
- `lint`, `typecheck`, `build`: sem erros.

Capturas em [`docs/etapa-06/`](etapa-06/).

## 4. Pontos de atenção

- **Telas de demonstração até a Etapa 7.** Painel, funil, leads e atividades ainda usam os 18 leads de teste, cujo arquivo é enviado inteiro ao navegador. O servidor decide **quais** a pessoa vê, mas alguém técnico conseguiria ler os dados de teste no código JavaScript da página. Isso deixa de existir na Etapa 7, quando essas telas passam a ler do banco pela porta única (que já está pronta e testada). Não é risco para dados reais: só há dados de teste nessas telas.
- **SQLite não tem permissão por usuário dentro do banco.** As travas desta etapa garantem consistência (lead sempre no funil do dono, histórico imutável). O "vendedor só vê o que é dele" é garantido pela porta única no servidor. Na migração para PostgreSQL (Etapa 13), dá para adicionar *Row Level Security* (o próprio banco filtrando por usuário).
- A regra "uma etapa com leads só pode ser removida depois de mover os leads" será aplicada junto com a personalização do funil (Etapa 8).
