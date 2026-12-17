# Etapa 11 — Auditoria e segurança

Status: **aguardando aprovação**

## Ações registradas na auditoria (quem, quando, IP, navegador, antes → depois)

| Grupo | Ações |
|---|---|
| Leads | criação, edição (campo a campo), anotação, mudança de etapa, ganho, perda, reabertura, **transferência**, **exclusão** |
| Atividades | criação, conclusão, reabertura |
| Funis | alteração de etapas (lista antes/depois), criação e remoção de etapa |
| Usuários e permissões | criação, edição, **mudança de perfil** (antes/depois), mudança de gestor, desativação, reativação, redefinição de senha, troca de senha |
| Configurações | itens de origem, serviço e motivo de perda (criar, renomear, ativar/desativar) |
| Acesso | login, login recusado, login bloqueado (excesso de tentativas), saída, encerramento de outras sessões |
| Segurança (novo) | **acesso negado**: página sem permissão, ação proibida, lead fora do alcance aberto pela URL, exportação sem permissão |
| Auditoria (novo) | exportação do registro (com os filtros usados) |

O registro é **somente leitura no próprio banco** (gatilhos bloqueiam alteração e exclusão — nem o administrador apaga).

## Tela de Auditoria (somente Admin)

- Filtros no servidor: quem, tipo de ação, período (de/até, horário de Brasília), busca no detalhe; 50 por página.
- Cada linha abre o **antes → depois** (IDs viram nomes: gestor, origem, serviço; valores em R$), IP, navegador e o link **"Tudo deste registro"** (histórico completo de um lead/usuário).
- **Exportar CSV** (abre no Excel em português), respeitando os filtros; até 10 mil linhas; protegido contra injeção de fórmulas. A exportação também fica registrada.

## Controles de segurança

| Controle | Como está implementado |
|---|---|
| RBAC | matriz única em `src/server/permissions/policy.ts`; auditoria, usuários, listas e exclusão de leads só Admin |
| Proteção de rotas | `proxy.ts` (sem sessão → login) + checagem no servidor em cada página e ação; páginas restritas nem geram o conteúdo |
| Propriedade do lead | escopo aplicado em toda consulta (camada única `src/server/data`) + gatilhos no banco; lead de outro vendedor responde "não encontrado" (não revela que existe) e a tentativa é registrada |
| Validação no servidor | zod em todos os formulários; limites de tamanho; parâmetros de URL inválidos são ignorados |
| Proteção de dados | senhas só como hash Argon2id; cookie de sessão httpOnly + SameSite; sessões caem ao desativar conta, trocar perfil ou redefinir senha |
| Cabeçalhos HTTP | CSP (sem scripts de terceiros, `frame-ancestors 'none'`), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP; cabeçalho `X-Powered-By` removido |
| Tratamento de erros | telas de erro sem detalhes técnicos, com código para localizar no log; erro inesperado em ação mostra mensagem amigável + código |
| Força bruta | limite de tentativas de login (Etapa 5), registrado como "Login bloqueado" |
| Dependências | `npm audit`: 0 vulnerabilidades |

## Correções encontradas pelos testes desta etapa

1. **Valor "1.500" era salvo como R$ 1,50** (ponto lido como decimal). Agora segue o padrão brasileiro: ponto = milhar.
2. Vendedor sem leads promovido a gestor ficava com um funil "órfão". Agora o funil vazio é removido; funil com histórico é preservado.
3. `?periodo=__proto__` passava na validação do dashboard (corrigido na Etapa 10, mesmo padrão aplicado aqui).
4. A tela "Acesso restrito" não tinha título principal (acessibilidade).

## Como testar

1. Entrar como `ana@teste.ocdt` e tentar abrir `/auditoria`, `/usuarios`, `/auditoria/exportar` e a URL de um lead do Bruno.
2. Entrar como `marcos@teste.ocdt` → Auditoria → tipo "Segurança": as tentativas da Ana aparecem com IP e navegador.
3. Editar um lead e abrir o registro "Lead editado" na Auditoria: campo, antes e depois.
4. Filtrar e clicar em **Exportar CSV**.
5. `npm test`.

## Resultados

- 141 testes automatizados (15 novos de segurança: tentativas de acesso indevido em todas as operações de lead, funções de Admin, trilha de auditoria, imutabilidade, filtros, CSV).
- Navegador: 22/22 verificações, 0 erros de console (CSP não bloqueia nada); regressões das Etapas 7, 8, 9 e 10: 28/28, 20/20, 21/21, 47/47.
- Capturas em `docs/etapa-11/`.

## Pendências para a hospedagem (Etapa 13)

- HTTPS obrigatório (HSTS) e cookie `Secure` dependem do domínio com certificado.
- O limite de tentativas de login e o filtro de repetição de "acesso negado" ficam na memória do servidor: com mais de um servidor, migrar para o banco/Redis.
- Política de retenção da auditoria (ex.: manter 5 anos) a definir.
