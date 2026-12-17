# Etapa 5 — Login, sessões e gestão de usuários

Status: **aguardando aprovação**

## 1. O que foi construído

### Login real
- Login individual por **e-mail e senha**, conferido no banco de dados.
- Senhas guardadas só como **hash Argon2id** (padrão recomendado pela OWASP). Nem o administrador vê a senha de ninguém.
- Mensagem de erro **genérica** ("E-mail ou senha incorretos."): ninguém descobre quais e-mails existem no sistema.
- **Proteção contra força bruta:** 5 erros seguidos no mesmo e-mail (no mesmo IP) bloqueiam por 15 minutos; 30 erros vindos do mesmo IP também bloqueiam.
- **"Manter conectado":** sessão de 30 dias. Sem marcar, a sessão vale até fechar o navegador (máximo de 12 horas).
- Quem já está logado e abre `/login` vai direto para o painel. Quem não está logado e abre qualquer página é levado ao login e, depois de entrar, **volta para a página que tentou abrir**.

### Sessões
- Cada login gera um token aleatório de 256 bits, enviado num cookie `httpOnly` (o JavaScript da página não consegue ler) e `SameSite=Lax` (bloqueia envio a partir de outros sites). Na hospedagem, o cookie também será só HTTPS.
- O banco guarda **apenas o hash** do token: quem copiar o banco não consegue usar as sessões.
- **A sessão é conferida no banco em toda requisição.** Por isso:
  - conta desativada perde o acesso **na hora**, mesmo com o navegador aberto;
  - logout encerra a sessão de verdade (não só apaga o cookie);
  - cookie forjado ou copiado de sessão encerrada não funciona.
- Tela **Minha conta** (clique no seu nome na barra lateral): mostra as sessões abertas (navegador, IP, horário) e permite **encerrar as outras sessões**.

### Senhas
- Regras: mínimo de 10 caracteres, com letras e números.
- **Primeiro acesso:** o administrador cria a conta com uma senha provisória. A pessoa é obrigada a criar a própria senha antes de usar o sistema e não consegue pular essa etapa.
- **Esqueci minha senha:** como ainda não há serviço de envio de e-mail, o administrador **redefine a senha** (senha provisória + troca obrigatória no próximo acesso). Ao redefinir, as sessões abertas da pessoa são encerradas.
- Trocar a própria senha encerra as outras sessões (útil se alguém descobriu a senha).

### Gestão de usuários (somente Administrador)
Tela **Usuários**, agora gravando no banco:
- **Criar** usuário: nome, e-mail, cargo, perfil (Administrador, Gestor, Vendedor), gestor responsável (para vendedores) e senha provisória. O vendedor novo já ganha o **próprio funil** com as etapas padrão.
- **Editar** nome, e-mail, cargo, perfil e gestor. Mudar o perfil de alguém desconecta a pessoa, para as novas permissões valerem imediatamente.
- **Desativar / reativar** conta. Desativar não apaga nada: histórico, leads e atividades continuam no banco.
- **Redefinir senha.**
- Travas de segurança:
  - o administrador não pode desativar a si mesmo nem mudar o próprio perfil;
  - sempre sobra pelo menos um administrador ativo;
  - não é possível mudar o perfil de um vendedor que tem leads (transferir antes — Etapa 9);
  - não é possível desativar ou mudar o perfil de um gestor que tem vendedores ativos;
  - e-mail não pode se repetir.
- A lista e as ações são verificadas **no servidor**: um vendedor ou gestor que abra `/usuarios` ou chame a ação diretamente recebe "Acesso restrito" e nada é consultado.

### Primeiro administrador real
```bash
npm run user:create-admin
```
Pergunta nome, e-mail, cargo e senha (a senha não aparece na tela). Cria um administrador **real** (não marcado como teste).

### Auditoria — "cada ação identifica o responsável"
Ficam registrados no banco, com autor, data/hora, IP e navegador:

| Ação | Registro |
|---|---|
| Login realizado | `auth.login` |
| Senha errada / e-mail inexistente | `auth.login_failed` |
| Tentativa em conta desativada | `auth.login_blocked` |
| Logout | `auth.logout` |
| Usuário criado / editado / mudança de perfil | `user.created` / `user.updated` / `user.role_changed` |
| Conta desativada / reativada | `user.deactivated` / `user.reactivated` |
| Senha redefinida pelo admin / trocada pela pessoa | `user.password_reset` / `user.password_changed` |

A tela de Auditoria passa a ler esses registros na Etapa 11.

## 2. Contas de TESTE

Servem só para conferir o sistema com cada perfil. Todas são dados de teste (e-mail `@teste.ocdt`, marcadas no banco e com o selo **Teste** na tela de Usuários).

**Senha de todas: `TesteOCDT2026`**

| E-mail | Perfil |
|---|---|
| marcos@teste.ocdt | Administrador (CEO) |
| juliana@teste.ocdt | Gestor |
| ana@teste.ocdt | Vendedor |
| bruno@teste.ocdt | Vendedor |
| camila@teste.ocdt | Vendedor |
| diego@teste.ocdt | Vendedor (conta **desativada** — o login é recusado) |

> Antes de colocar dados reais, desative as contas de teste (ou recrie o banco sem elas com `SEED_TEST_DATA=false`). Isso será tratado na Etapa 13.

## 3. Como testar

```bash
git pull
npm install
npm run setup               # atualiza o banco e define a senha das contas de teste
npm run user:create-admin   # cria o SEU administrador
npm run dev
```

Roteiro sugerido em http://localhost:3000:

1. Abra http://localhost:3000/usuarios sem estar logado → vai para o login.
2. Erre a senha → "E-mail ou senha incorretos." Erre 5 vezes → bloqueio de 15 minutos.
3. Entre com o seu admin → volta para Usuários.
4. Crie um vendedor com uma senha provisória.
5. Numa **janela anônima**, entre com esse vendedor → é obrigado a criar a própria senha.
6. Ainda logado como vendedor, abra `/usuarios` → "Acesso restrito".
7. Na janela do admin, **desative** o vendedor. Na janela anônima, clique em qualquer menu → volta para o login.
8. Reative, use **Redefinir senha** e confirme que a senha antiga parou de funcionar.
9. Clique no seu nome (barra lateral) → **Minha conta**: troque a senha e veja as sessões abertas.
10. Feche e reabra o navegador com "Manter conectado" marcado → continua logado. Reinicie o `npm run dev` → continua logado (as sessões ficam no banco).

## 4. Resultados dos testes

- **Testes automáticos:** `npm test` → **36/36 aprovados** (12 do banco + 24 novos de login, sessão, senha e usuários).
- **Teste no navegador (Playwright, servidor de produção):** **27/27 cenários aprovados**, **0 erros** no console — todos os itens do roteiro acima, mais cookie forjado, `httpOnly`/`SameSite`, validade do cookie e persistência ao reabrir o navegador e reiniciar o servidor.
- `npm run user:create-admin`: testado no terminal interativo (senha não aparece na tela), com e-mail repetido e senha fraca.
- `npm run lint`, `npm run typecheck`, `npm run build`: sem erros.

Capturas em [`docs/etapa-05/`](etapa-05/).

## 5. Pontos de atenção

- **Leads, funis, atividades e painéis ainda usam dados de teste** e não gravam (Etapa 7). A faixa amarela no topo avisa isso. Nas telas de demonstração, o seu admin real enxerga os dados do admin de teste.
- **As permissões por perfil nos dados de leads/funis** (vendedor não vê o que é de outro, nem por URL) serão aplicadas no servidor na **Etapa 6**. Nesta etapa a proteção no servidor cobre login, sessões e a gestão de usuários.
- **O limite de tentativas fica na memória do servidor:** zera se o `npm run dev` for reiniciado. Na hospedagem (Etapa 13) pode ir para o banco.
- **Recuperação de senha por e-mail** depende de um serviço de envio (ex.: Resend, Amazon SES). Até lá, quem redefine é o administrador.
- O primeiro acesso de cada pessoa exige trocar a senha provisória; as **contas de teste** foram criadas já com a senha de teste para facilitar a conferência.
