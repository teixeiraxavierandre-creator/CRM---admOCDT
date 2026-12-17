# Etapa 9 — Transferência de leads

Status: **aguardando aprovação**

## Como funciona

**Quem transfere:**
- Gestor: entre vendedores da equipe dele.
- Admin: entre quaisquer vendedores.
- O vendedor não transfere, nem o próprio lead.

**Onde:**
- Ficha do lead → **Transferir**.
- Lista de leads → marque os leads → **Transferir** (em lote).
- Equipe → **Leads / transferir carteira**: abre a lista já filtrada pelo vendedor.

**O que acontece, tudo numa única transação no banco:**
1. O lead **não é copiado**. Um único UPDATE troca o dono, então não existe duplicidade.
2. Histórico, anotações e atividades continuam ligados ao mesmo lead, então **vão junto**.
3. As **tarefas em aberto** passam para o novo vendedor. As concluídas guardam quem as fez.
4. A **etapa é convertida** para o funil do novo vendedor. O sistema sugere a etapa de mesmo nome; se não houver, a primeira etapa do mesmo tipo. O gestor pode trocar antes de confirmar. Leads ganhos ou perdidos continuam ganhos ou perdidos.
5. Fica registrado em **Transferências**:
   - quem transferiu (o gestor), o vendedor anterior e o novo vendedor;
   - a etapa de origem e a de destino;
   - quantas tarefas foram reatribuídas;
   - o motivo, a data e o horário.

   A transferência também entra na linha do tempo do lead e na Auditoria.
6. O **vendedor anterior perde o acesso na hora**: todo acesso é conferido no servidor pelo dono atual, a cada requisição.
   - Se ele estiver com a página aberta, a próxima ação é recusada e a tela passa a mostrar "Lead não encontrado".
7. **Lote é tudo ou nada.** Se um lead falhar, nenhum é transferido.
8. **Concorrência:** se duas pessoas transferirem o mesmo lead ao mesmo tempo, só uma transferência vale. A outra recebe um aviso, sem registro duplicado.

### Travas novas no banco (`prisma/migrations/20261217220000_transfer_guards`)
- Trocar o dono de um lead sem um registro de transferência correspondente é **recusado**, mesmo direto no banco.
- Se o dono mudar, as tarefas em aberto acompanham o novo dono automaticamente (rede de segurança).
- O registro de transferência não pode ser alterado nem apagado.

## Como testar

```bash
npm run db:deploy
npm run dev
```

1. Entre como `ana@teste.ocdt` (senha `TesteOCDT2026`) e deixe aberta a ficha do **Bistrô Alecrim**.
2. Em outra janela anônima, entre como `juliana@teste.ocdt`. Abra o mesmo lead → **Transferir** → Bruno Costa. Confira a etapa sugerida e confirme.
3. Volte à janela da Ana e tente salvar uma anotação. A ação é recusada e o lead some.
4. Entre como `bruno@teste.ocdt`: o lead está no funil dele, com o histórico e as tarefas.
5. Como Juliana, em **Leads**, filtre por Camila, marque dois leads → **Transferir** → Ana.
6. Confira o menu **Transferências** e, como `marcos@teste.ocdt`, a **Auditoria**.

## Resultados

- `npm test`: **111/111**, sendo 16 testes novos em `tests/transfers/transfer.test.ts`.
- Lint, typecheck e build: OK.
- Navegador (banco novo): **21/21**, com 0 erros no console.
- Persistência após reiniciar: 3/3.
- Regressão: Etapa 7 28/28; Etapa 8 20/20.
- Telas: `docs/etapa-09/`.
