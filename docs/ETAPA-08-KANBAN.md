# Etapa 8 — Funis Kanban

Status: **aguardando aprovação**

## O que foi construído

| Função | Onde | Quem pode |
|---|---|---|
| **Arrastar** cartões entre etapas (mouse; no celular, toque e segure; no teclado, Tab até o cartão, espaço, setas ←/→ e Enter) | Funil | quem enxerga o lead (vendedor: só os dele; gestor: equipe; admin: todos) |
| Mover pela ficha (botões das etapas) | ficha do lead | idem |
| **Ganho**: status "Venda concluída" e data de fechamento | botão Ganho, ou arrastar para a coluna | idem |
| **Perdido**: motivo padronizado **obrigatório** e comentário opcional | botão Perdido, ou arrastar para a coluna (abre o diálogo) | idem |
| **Reabrir negociação** (volta para uma etapa escolhida e limpa o motivo) | ficha de lead ganho/perdido | idem |
| **Personalizar o funil**: renomear, trocar cor, reordenar, criar e remover etapas | Configurações → Meu funil | o vendedor (o próprio funil) e o Admin (qualquer funil). O gestor não edita funis |
| Filtros: vendedor, busca, origem, mostrar/ocultar fechadas | Funil | — |

Regras:
- "Venda concluída" e "Perdido" são fixas. Uma etapa só pode ser removida se estiver vazia. Nomes não podem se repetir. Cada funil tem de 1 a 15 etapas em andamento.
- Na visão "Todos os vendedores", etapas de mesmo nome viram uma coluna só. Ao soltar um cartão ali, ele vai para a etapa correspondente **no funil do dono do lead**.
- Cada movimento grava, numa única transação, o lead, a linha do tempo (Etapa / Ganho / Perdido / Reaberto) e a auditoria com o autor.
- O movimento aparece na tela na hora. Se o servidor recusar, o cartão volta para o lugar e aparece um aviso de erro.

### Travas novas no banco (`prisma/migrations/20261217200000_pipeline_guards`)

Elas valem mesmo fora do sistema:
- O status do lead precisa corresponder ao tipo da etapa.
- Um lead perdido precisa de motivo.
- Um lead não entra em etapa removida.
- Uma etapa com leads não pode ser removida nem apagada.
- As etapas finais não mudam de tipo nem são removidas.

## Como testar

```bash
npm run db:deploy   # aplica a migração nova no seu banco
npm run dev
```

1. Entre como `ana@teste.ocdt` (senha `TesteOCDT2026`) e abra **Meu funil**.
   - Arraste um cartão para outra etapa.
   - Arraste outro para **Perdido**: o motivo é obrigatório.
   - Recarregue a página: tudo continua no lugar.
2. Na ficha de um lead, use os botões das etapas, **Ganho** e **Reabrir negociação**.
3. Em **Configurações → Meu funil**, renomeie, crie, reordene e troque a cor de uma etapa, e salve. A lixeira fica bloqueada nas etapas com leads.
4. Entre como `juliana@teste.ocdt` e arraste leads da equipe na visão geral.
5. Entre como `marcos@teste.ocdt` e edite o funil de qualquer vendedor. Confira a Auditoria.

## Resultados

- `npm test`: **95/95**, com 14 testes novos em `tests/pipeline/pipeline.test.ts`.
- Lint, typecheck, build e `npm audit`: OK.
- Navegador (banco novo, servidor de produção): **20/20**, com 0 erros no console.
- Persistência após reiniciar o servidor: 4/4.
- Regressão da Etapa 7: 28/28.
- Telas: `docs/etapa-08/`.
