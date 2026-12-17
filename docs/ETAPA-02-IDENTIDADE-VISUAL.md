# CRM OCDT — Etapa 2: Identidade visual

> Status: **aguardando escolha da direção visual** e aprovação para a Etapa 3.

## O que foi entregue

- Projeto Next.js 16 + TypeScript + Tailwind CSS 4 criado (base para todas as próximas etapas).
- Página `/design-system` com 3 direções visuais alternáveis em tempo real:
  - **A · Laranja Turbo** — grafite + laranja `#FF5A1F`. Energia, velocidade, chamada para ação.
  - **B · Lima Neon** — preto esverdeado + lima `#C6F432`. Ousado, digital, alto impacto.
  - **C · Violeta Ultra** — preto arroxeado + violeta `#6D3BFF`. Premium, tecnologia, IA.
- Tokens de design (cores, raio, sombras) em `src/app/globals.css`.
- Componentes reutilizáveis em `src/components/ui`: Button, Badge, Field/Input/Select/Textarea, Card, Avatar, KpiCard.
- Símbolo provisório (funil + seta de crescimento) em `src/components/brand/logo.tsx`.
- Capturas de tela em `docs/identidade-visual/`.

## Regras visuais definidas

- **Verde = ganho, vermelho = perda.** Por isso nenhuma das direções usa verde ou vermelho como cor de marca.
- Cor de marca com moderação: botão principal, item ativo do menu, destaques.
- Menu lateral escuro, área de trabalho clara.
- Fonte Plus Jakarta Sans; números com largura fixa (valores em R$ alinhados).
- Contraste de texto no padrão de acessibilidade WCAG AA.
- Respeita "reduzir movimento" do sistema operacional.

## Como testar no seu computador

```bash
git clone https://github.com/teixeiraxavierandre-creator/CRM---admOCDT.git
cd CRM---admOCDT
git checkout claude/keen-cori-typo9b
npm install
npm run dev
```

Abra http://localhost:3000 — você será levado para a página de identidade visual.

## Pontos em aberto

- Escolha da direção (A, B ou C) ou ajustes nela.
- Se a OCDT já tem logo e cores oficiais, enviar os arquivos para substituir o símbolo provisório.
- Modo escuro: não previsto nesta fase (pode entrar depois).
