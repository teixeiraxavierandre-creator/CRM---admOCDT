# CRM OCDT — Etapa 3: Interface principal

> Status: **concluída** — aguardando aprovação para a Etapa 4 (banco de dados local).

## O que foi entregue

Estrutura completa de navegação do CRM com a identidade OCDT, funcionando em computador e celular.

| Tela | Rota | Perfis |
|---|---|---|
| Login | `/login` | todos (visual; autenticação real na Etapa 5) |
| Dashboard | `/dashboard` | CEO, Gestor e Vendedor — conteúdo diferente por perfil |
| Funil Kanban | `/funil` | todos (Admin/Gestor escolhem o vendedor; Vendedor vê só o seu) |
| Leads (lista) | `/leads` | todos |
| Ficha do lead | `/leads/[id]` | todos, conforme o escopo de acesso |
| Atividades | `/atividades` | todos |
| Equipe | `/equipe` | Admin e Gestor |
| Transferências | `/transferencias` | Admin e Gestor |
| Usuários | `/usuarios` | Admin |
| Auditoria | `/auditoria` | Admin |
| Configurações | `/configuracoes` | Admin (listas + funil) e Vendedor (próprio funil) |
| Identidade visual | `/design-system` | referência |

### O que já funciona de verdade
- Navegação, menu lateral por perfil, menu de celular.
- Busca global (barra superior) → lista de leads filtrada.
- Filtros, abas, ordenação por coluna e paginação na lista de leads.
- Filtros do funil (vendedor, texto, origem, mostrar ganhas/perdidas) com totais por etapa.
- Dashboards calculados a partir dos dados (totais, conversão, valor por etapa, comparativo da equipe, atenção).
- Ficha do lead: linha do tempo, abas, botões **WhatsApp** (abre wa.me), **Ligar** (tel:) e **E-mail** (mailto:).
- Janelas de: novo lead (com validação), transferência, perda com motivo obrigatório, atividade, exclusão (só Admin), usuário.
- Seletor **"Ver como"** para visualizar o sistema como Administrador, Gestor ou Vendedor.

### O que ainda é só interface (e avisa isso ao clicar)
Gravar dados: salvar lead, anotação, atividade, transferência, ganho/perda, mudança de etapa, usuários,
configurações e logout. Cada botão mostra em qual etapa passa a gravar. Arrastar cartões: Etapa 8.

## Dados de teste
Todos os dados estão em `src/lib/demo/data.ts`, marcados como teste, e uma faixa amarela em todas as telas
avisa "Modo demonstração". Esse arquivo será removido quando as telas forem ligadas ao banco (Etapas 4 a 7).

## Importante sobre permissões
O seletor "Ver como" e o bloqueio "Acesso restrito" são **apenas uma prévia visual**. A segurança real
(no servidor e no banco, impossível de burlar pela URL) é construída nas Etapas 5 e 6.

## Testes realizados
- Build de produção, TypeScript e ESLint: sem erros.
- Teste automatizado no navegador (Playwright): todas as 11 rotas nos 3 perfis, menus corretos por perfil,
  bloqueios de acesso, vendedor sem acesso ao lead de outro vendedor, busca, validação do formulário,
  janelas e menu de celular. **0 erros no console.**

## Capturas
`docs/etapa-03/`
