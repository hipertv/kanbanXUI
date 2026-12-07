# Diagnóstico — Versão completa do Gestor XUI (produção) vs. `src/` atual

**Data:** 2026-12-07 · **Tipo:** somente leitura · **Nenhum arquivo de `src/` foi alterado.**

## Contexto

O site em produção (`gestor.hiperapps.online`) exibe elementos que não existem no `src/`
atual deste projeto: painel "Teste Rápido" (planos BLINDER/ESPORTE com botão "Gerar teste"),
botão "Atualizar Dashboard" com faixa "Última consulta ao Gestor XuI", KPIs consultando o
Gestor XUI ("39 clientes na base XUI", "Conexões ao vivo") e os menus "DNS de Revendas",
"Contatos Banidos" e "Solicitações de Conexão".

## (a) O que o zip contém

`GESTOR-XUI-ORIGINAL-20261207-015359.zip` (~6 MB, raiz do projeto) **não pôde ser extraído
nem lido nesta sessão** (ferramentas de texto apenas, sem utilitário de zip). Seu conteúdo
real precisa ser confirmado com `unzip -l GESTOR-XUI-ORIGINAL-20261207-015359.zip`.

O que existe ao redor dele no projeto:

- **`source/`** — árvore Vite/React completa (App.tsx, pages, services, hooks, pocketbase
  hooks/migrations, configs). É o candidato real a "versão original"; **não contém** as
  strings de produção acima nem os services `xui`/`xuiPlans`.
- **`domain-v1/`** — backend PocketBase completo do XUI (hooks, migrations, engines Python
  de trial/renewal) + **`prepared-hooks/XuiQuickTest-ready.tsx`** e **`XuiQuickTest-popup.tsx`**
  (componentes frontend órfãos, com "Teste Rápido" / "Gerar teste").

## (b) É a versão completa do site em produção?

**Não comprovável a partir do zip nesta sessão.** Verificado por grep em todo o projeto:

- "Teste Rápido" e "Gerar teste" existem **só** em `domain-v1/prepared-hooks/XuiQuickTest-*.tsx`.
- "BLINDER", "ESPORTE", "Atualizar Dashboard", "Última consulta", "DNS de Revendas",
  "Contatos Banidos", "Solicitações de Conexão" **não existem em nenhum arquivo de texto
  do projeto** (nem `src/`, nem `source/`, nem `domain-v1/`).
- `src/pages/Dashboard.tsx` atual: KPIs "Receita do mês (Pix)", "Clientes ativos",
  "Conexões agora" e botão "Sincronizar Sigma" — nada de consulta ao Gestor XUI.
- "39 clientes na base" não é string fixa: o footer é montado dinamicamente
  (`` `${data.clients.length} clientes na base` ``). O "39" da produção vem do dado real;
  a mesma linha de código já produz esse texto. **Não é evidência de versão diferente.**
- `XuiQuickTest-ready.tsx` importa `@/services/xui` e `@/services/xuiPlans`, que **não
  existem** nem em `src/` nem em `source/src/services/`. Sem eles, o componente não compila.

## (c) Arquivos necessários para restaurar a versão completa (lista — NÃO restaurado)

### Painel "Teste Rápido" no Dashboard

1. `src/services/xui.ts` — exportar `listXuiPanels()` e tipo `XuiPanel` (não existe em
   lugar nenhum do projeto; precisaria vir do zip ou ser escrito contra o backend
   `domain-v1/hooks/xui_panels.pb.js`).
2. `src/services/xuiPlans.ts` — exportar `listXuiCommercialPlans()`, `formatXuiDuration()`
   e tipo `XuiCommercialPlan` (backend correspondente: `xui_native_plans.pb.js`).
3. Copiar `domain-v1/prepared-hooks/XuiQuickTest-ready.tsx` → `src/components/XuiQuickTest.tsx`.
4. Montá-lo em `src/pages/Dashboard.tsx`.

O backend do teste rápido já existe (`xui_quick_trial.pb.js`, endpoint
`/backend/v1/xui/quick-trial`). **O gap é 100% frontend.**

### Menus "DNS de Revendas", "Contatos Banidos", "Solicitações de Conexão"

Nenhum arquivo com essas strings foi encontrado no projeto. Essas telas (e "Atualizar
Dashboard" / faixa "Última consulta" / KPIs do XUI) só podem estar **dentro do zip** ou no
deploy de produção. Próximo passo: `unzip -l` no zip — se ele contiver os services
`xui.ts`/`xuiPlans.ts` e essas strings, ele é a versão completa; a restauração seria copiar
services + componentes + ajustes de rotas em `src/App.tsx` e menus em `src/components/Layout.tsx`.

## Rotas e estrutura atuais (`src/App.tsx`, idênticas em `source/`)

`/login`, `/` (Dashboard), `/clientes`, `/revendedores`, `/planos-servidores`, `/cobrancas`,
`/financeiro`, `/relatorio-vendas`, `/auditoria`, `/configuracoes`, `/crm`, `/sdr`,
`/atendimento`, `/atendimento-audio`, `/motores-ia`, `/checkout`.
Não há rota para DNS de revendas, contatos banidos nem solicitações de conexão.

## Regra respeitada

O código original do kanbanXUI em `src/` não foi recriado nem refatorado; `domain-v1/`,
`source/` e o zip ficaram intactos.
