# CRM OCDT — Etapa 2: Identidade visual

> Status: **identidade oficial aplicada** — aguardando aprovação para a Etapa 3.

## Decisão

Usar a identidade visual oficial **O Cara do Tráfego** (logo enviado em PDF vetorial). As três direções
provisórias (Laranja, Lima, Violeta) foram descartadas.

## Paleta (extraída do arquivo vetorial do logo)

| Cor | Hex | Uso no CRM |
|---|---|---|
| Vermelho OCDT | `#DD4C43` | Perdido / erro (texto: `#C93A31`) |
| Verde OCDT | `#30B365` | Ganho / sucesso (texto: `#1A7D43`) |
| Amarelo OCDT | `#EBB516` | Atenção / atraso (texto: `#8F6A00`) |
| Azul OCDT | `#3E8CD2` | Ação e informação (botões: `#2F78BD`) |
| Grafite OCDT | `#252928` | Menu lateral e texto principal |
| Cinza OCDT | `#7B8288` | Textos auxiliares |

As 4 barras do logo viram **significado** no CRM: verde = ganho, vermelho = perdido, amarelo = atenção, azul = ação.
Os tons "de texto" são versões escurecidas das cores da marca para atingir contraste WCAG AA.

## Tipografia

**Google Sans** — mesma família do letreiro do logo. Números com largura fixa para valores em R$.

## Arquivos da marca (`public/brand/`)

| Arquivo | Uso |
|---|---|
| `ocdt-logo-original.pdf` | Original enviado |
| `ocdt-logo-vertical.svg` | Logo completo, fundo claro (tela de login) |
| `ocdt-logo-vertical-negativo.svg` | Logo completo, fundo escuro (letreiro em branco) |
| `ocdt-simbolo.svg` | Mascote + barras, sem letreiro (menu, ícone, favicon) |

Assinatura visual: faixa com as 4 barras (`BrandBars`) no topo do menu e das páginas.

## Como testar

```bash
npm install
npm run dev
```

Abra http://localhost:3000 (redireciona para `/design-system`).

## Capturas

`docs/identidade-visual/`: topo, prévia do app, cores, aplicações do logo e página completa.

## Pontos de atenção

- O símbolo é vertical (mais alto que largo); como favicon ele fica estreito na aba do navegador.
  Se existir uma versão quadrada do mascote, ela pode substituir o favicon.
- O letreiro cinza original (`#7B8288`) tem contraste baixo em fundo escuro; por isso existe a versão negativa.
- Modo escuro: não previsto nesta fase.
