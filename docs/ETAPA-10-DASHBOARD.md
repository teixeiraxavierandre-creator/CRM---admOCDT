# Etapa 10 — Dashboards por perfil

Status: **aguardando aprovação**

## O que foi feito

- Os indicadores são **calculados no servidor** (`src/server/dashboard/service.ts`), a partir dos dados já filtrados pelo escopo de quem está logado (mesma "porta única" de dados das etapas anteriores). O navegador recebe só números agregados, nunca a lista de leads de quem ele não pode ver.
- Funções de cálculo puras e testadas em `src/lib/dashboard.ts`.
- Filtros na URL: `?periodo=mes|30d|90d|ano|tudo` (padrão: este mês) e `?vendedor=<id>` (só CEO/gestor).
  - Vendedor: o parâmetro `vendedor` é ignorado — continua vendo só os próprios dados.
  - Gestor: só filtra vendedores da própria equipe (conferido no banco); vendedor de outra equipe é ignorado.
  - Período inválido volta para "Este mês".

## O que cada perfil vê

| Indicador | CEO | Gestor | Vendedor |
|---|:-:|:-:|:-:|
| Total de leads (empresa / equipe / próprios) | ✔ | ✔ | ✔ |
| Oportunidades no período | ✔ | | |
| Negociações em andamento (quantidade e valor) | ✔ | ✔ | ✔ |
| Vendas concluídas / perdidas | ✔ | ✔ | ✔ |
| Taxa de conversão (individual no vendedor) | ✔ | ✔ | ✔ |
| Valor total das oportunidades | ✔ | | |
| Valor vendido e ticket médio | ✔ | ✔ | ✔ |
| Leads sem contato | | ✔ | |
| Oportunidades que precisam de acompanhamento/atenção | ✔ | ✔ | ✔ |
| Leads por etapa | ✔ | ✔ | ✔ |
| Comparativo da equipe + desempenho individual (clique filtra) | ✔ | ✔ | |
| Vendas nos últimos 6 meses, ciclo médio | ✔ | ✔ | ✔ |
| Motivos de perda | ✔ | ✔ | ✔ |
| Resultados por origem (canal) | ✔ | ✔ | ✔ |
| Próximas atividades | ✔ | ✔ | ✔ |

## Definições

- **Retrato atual** (não depende do período): total de leads, negociações em andamento, leads por etapa, leads sem contato, precisam de atenção, próximas atividades.
- **Do período**: oportunidades = leads criados no período; vendas concluídas/perdidas = pela **data de fechamento**; valor vendido = soma dos ganhos fechados no período.
- **Taxa de conversão** = ganhas ÷ (ganhas + perdidas) no período. Sem vendas encerradas mostra "—" (não 0%).
- **Ticket médio** = valor vendido ÷ vendas concluídas. **Ciclo médio** = dias entre criação e ganho.
- **Leads sem contato** = leads abertos ainda na 1ª etapa do funil do dono.
- **Precisam de atenção** = atividade atrasada, sem próxima atividade ou parado há muitos dias.
- **Comparação** (setas verde/vermelha): mesmo número de dias imediatamente antes do período. Conversão compara em pontos percentuais. "Todo o período" não tem comparação.
- Datas no fuso de Brasília.

## Como testar

1. `npm run dev` e entrar com `marcos@teste.ocdt` (CEO), `juliana@teste.ocdt` (gestora) e `ana@teste.ocdt` (vendedora) — senha `TesteOCDT2026`.
2. Trocar o período; trocar o vendedor (CEO/gestor) ou clicar no nome na tabela "Desempenho individual".
3. Como vendedora, tentar `/dashboard?vendedor=<id do Bruno>`: nada muda.
4. `npm test` (126 testes, 15 novos em `tests/dashboard/`).

## Resultados

- 126/126 testes automatizados; lint, typecheck e build OK.
- Teste no navegador: 47/47 verificações, 0 erros no console; regressões das etapas 7, 8 e 9: 28/28, 20/20, 21/21.
- Capturas em `docs/etapa-10/`.

## Limitações conhecidas

- O cálculo carrega a carteira do escopo inteira a cada abertura do dashboard — ótimo para o volume atual (centenas/poucos milhares de leads). Acima de ~20 mil leads, convém trocar por consultas agregadas no banco.
- "Oportunidades" = leads criados; o CRM não separa lead de oportunidade.
- Sem metas por vendedor (não fazia parte do escopo).
