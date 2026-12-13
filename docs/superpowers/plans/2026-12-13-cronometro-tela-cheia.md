# Cronômetro em tela cheia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ao iniciar uma mamada, abrir uma tela cheia escura com anel grande até a média, bebê animado e tela sempre acesa.

**Architecture:** Tudo em `index.html`. A média e a fração do anel são funções puras no bloco LOGIC (testadas com `node --test`).
A tela cheia é um `<dialog id="timerSheet">` aberto com `showModal()`, atualizado pelo mesmo `setInterval` de 1 s que já chama `renderTop`.
A tela acesa usa `navigator.wakeLock.request('screen')`.

**Tech Stack:** HTML + CSS + JS puro; SVG à mão; testes `node --test tests/` (zero pacotes).

**Spec:** `docs/superpowers/specs/2026-12-13-cronometro-tela-cheia-design.md`

## Global Constraints
- Um só `index.html`; sem bibliotecas nem imagens externas (bebê e coração em SVG inline).
- `babylog.timer` (`{side, start}`) continua a ser a única fonte da mamada em curso; nenhuma chave nova.
- `?a=left|right` continua a iniciar/parar (o mesmo `toggleSide`).
- Cores (spec): noite fundo `#1A1316`, texto `#F2E4DE`, trilho `#3A2D32`, anel esquerdo `#E79AAE`, pele `#E8C3AE`;
  dia fundo `#F7EEE6`, texto `#3D2B33`, trilho `#F1E5DC`, anel esquerdo `#EE9FB2`, pele `#F6D9C6`, corações `#E58AA1`.
  Direito usa a cor do direito (`--c-right`) no anel e no título.
- Média = últimas 10 mamadas do mesmo lado; < 3 → 15 min e sem texto "média". Passou da média → anel cheio.
- Animação: bebê escala 1 → 1,06 em ~3,2 s; corações a cada ~1,6 s, ~4,8 s cada, no máximo 3; `prefers-reduced-motion` → parado e sem corações.
- Tocar no anel ou no fundo não faz nada.

## Review Focus
1. **Recarregar com mamada em andamento** → a tela cheia abre sozinha e o tempo continua a partir de `timer.start` (Task 2, verificação no navegador).
2. **Etiqueta `?a=left` com mamada do esquerdo a correr** → para, salva e a tela cheia não abre (Task 2).
3. **Trocar de lado** → salva o lado atual, inicia o outro, a tela fica aberta e o anel muda para a cor do direito (Task 2).
4. **Navegador sem Wake Lock ou pedido recusado** → nenhum erro; a tela cheia funciona igual (Task 2: `navigator.wakeLock` ausente).
5. **Mamada mais longa que a média** → `ringFraction` devolve 1, nunca > 1 nem NaN (Task 1, teste).

---

### Task 1: Média e fração do anel

**Files:** Modify `index.html` (bloco LOGIC), `tests/logic.test.mjs`

**Interfaces:**
- Produces: `avgFeed(entries, side) -> number | null` — média em minutos (arredondada) das últimas 10 entradas com `type === side` (por `start`), `null` se houver menos de 3.
- Produces: `ringFraction(elapsedMs, avgMin) -> number` — `elapsedMs / ((avgMin || 15) * 60000)`, limitada a `[0, 1]`.

- [ ] **Step 1: Tests** — `avgFeed` com 2 mamadas do esquerdo → `null`; com 12 do esquerdo (10, 10, 20, 20, … as 10 mais recentes somando 150) → `15`; ignora mamadas do direito e pump; `ringFraction(7.5*60000, 15)` → `0.5`; `ringFraction(20*60000, 15)` → `1`; `ringFraction(7.5*60000, null)` → `0.5`; `ringFraction(-1000, 15)` → `0`.
- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL (`avgFeed is not a function`).
- [ ] **Step 3: Implement** ambas no bloco LOGIC, perto de `lastFeed`.
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS (todos).
- [ ] **Step 5: Commit** "feat: média das mamadas por lado para o anel".

### Task 2: Tela cheia, botões e tela acesa

**Files:** Modify `index.html`

**Interfaces:**
- Consumes: `avgFeed`, `ringFraction`, `toggleSide(side)`, `cancelTimer()`, `timer`, `SIDE`, `pad`, `cap`.
- Produces (DOM): `openTimerSheet()`, `closeTimerSheet()`, `renderTimerSheet()`; `<dialog id="timerSheet">` com `#tsSide`, `#tsTime`, `#tsSub`, `#tsRing` (círculo SVG de progresso), botões `#tsStop`, `#tsSwap`, `#tsCancel`, `#tsMin`.

- [ ] **Step 1: Markup e CSS** — `<dialog id="timerSheet" class="timerSheet">` em tela cheia (`width/height:100%`, `max-width/height:none`, sem borda, `margin:0`), fundo por tema (`[data-theme=dark] .timerSheet{background:#1A1316}`, claro `#F7EEE6`); anel SVG `viewBox 0 0 320 320`, `r=148`, traço 14, `stroke-linecap:round`, começa às 12h (`rotate(-90 160 160)`), largura `min(82vw, 340px)`; tempo `font-size:76px` tabular; botões embaixo: `#tsStop` "Parar e salvar" (72 px, `--primary`), linha com `#tsSwap` "Trocar p/ direito|esquerdo" (cor do outro lado) e `#tsCancel` "Cancelar"; `#tsMin` no canto de cima à direita com `aria-label="Minimizar"` e chevron SVG. Lado direito: classe `right` no dialog muda anel e título para `var(--c-right)`.
- [ ] **Step 2: Comportamento** —
  - `renderTimerSheet()`: se `!timer` sai; tempo `mm:ss` desde `timer.start`; `#tsRing` `stroke-dashoffset = C * (1 - ringFraction(...))` com `C = 2π·148`; `#tsSub` = `"média N min · desde HH:MM"` ou só `"desde HH:MM"` quando `avgFeed` é `null`. Chamado no `setInterval` de 1 s (junto com `renderTop`) só se o dialog estiver aberto.
  - `openTimerSheet()`: `showModal()` se ainda fechado, `renderTimerSheet()`, pede o Wake Lock (try/catch; ignora se `navigator.wakeLock` não existe).
  - `closeTimerSheet()`: `close()` e solta o Wake Lock.
  - `toggleSide`: ao **iniciar** um lado → `openTimerSheet()`; ao parar → `closeTimerSheet()`.
  - `#tsStop` → `toggleSide(timer.side)`; `#tsSwap` → `toggleSide(outro lado)` (salva e inicia; a tela fica aberta); `#tsCancel` → `cancelTimer()` + fechar; `#tsMin` e o evento `cancel` do dialog (voltar do Android / Esc) → fechar sem parar.
  - `#lastText` com mamada a correr: clique → `openTimerSheet()`.
  - No carregamento: depois de tratar `?a=`, se `timer` existir → `openTimerSheet()`.
  - `visibilitychange` visível com o dialog aberto → pedir o Wake Lock de novo.
- [ ] **Step 3: Run** `node --test tests/` — Expected: PASS (nada quebrou).
- [ ] **Step 4: Verificar no navegador** (412×915, claro e escuro): iniciar pelo botão → abre; `?a=left` de novo → para, salva, fecha; recarregar com mamada a correr → abre com o tempo certo; trocar → nova entrada + anel azul; cancelar → sem entrada nova; minimizar e tocar na linha → reabre; com `navigator.wakeLock` removido (`delete navigator.wakeLock` não funciona — testar com `Object.defineProperty(navigator,'wakeLock',{value:undefined})`) → abre sem erro no console.
- [ ] **Step 5: Commit** "feat: cronômetro em tela cheia com tela sempre acesa".

### Task 3: Bebê animado, corações e documentação

**Files:** Modify `index.html`; atualizar `CLAUDE.md` (local, não versionado)

- [ ] **Step 1:** SVG do bebê (símbolo `#baby`, `viewBox 0 0 120 110`: cabeça r38 em (56,60), orelhas r9, caracol, olhos fechados felizes, bochechas, sorriso) centralizado logo abaixo do anel (rosto alinhado ao centro do anel), 118×108 px, animação `breathe` 3,2 s; três corações (`#heart`, 18×17 px) que sobem ~190 px a partir do bebê até ao meio do anel em 4,8 s com atrasos 0 / 1,6 / 3,2 s; `@media(prefers-reduced-motion:reduce)` → sem animação e corações escondidos. Cores do spec por tema.
- [ ] **Step 2: Verificar no navegador** em 412×915 e 390×844, claro e escuro: bebê centrado sob o anel, nada sobrepõe os botões; emular `prefers-reduced-motion` → parado.
- [ ] **Step 3:** `CLAUDE.md` "Estado atual": tela cheia do cronômetro (abre ao iniciar, anel até a média das últimas 10 do mesmo lado, tela acesa via Wake Lock, bebê animado).
- [ ] **Step 4: Run** `node --test tests/` — PASS. **Commit** `index.html` "feat: bebê animado no cronômetro".
