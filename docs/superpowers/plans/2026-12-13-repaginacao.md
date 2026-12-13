# Repaginação do Baby Log — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nova paleta rosa bebê + creme com noturno Cacau rosado por horário, resumo no topo, editar/adicionar registros e gráficos com seletor de período, em PT-BR.

**Architecture:** Tudo continua em `index.html`. A lógica pura (sem DOM) fica num bloco marcado
`/* ===== LOGIC START ===== */ … /* ===== LOGIC END ===== */` dentro do `<script>`, que o teste em Node extrai e
executa num `vm` — assim testamos sem dependências e sem mudar o app para módulos. O resto do script (DOM) usa essas funções.

**Tech Stack:** HTML + CSS + JS puro (ES5/ES2015 sem módulos), SVG à mão. Testes: `node --test` (Node 26, embutido, zero pacotes).

**Spec:** `docs/superpowers/specs/2026-12-13-repaginacao-design.md`

## Global Constraints
- Um único `index.html`; nenhuma biblioteca, fonte externa ou build.
- Chaves `babylog.entries`, `babylog.timer` e formato `{id, type, start, min, ml}` inalterados; `type ∈ left|right|pump|water`.
- `WATER_ML = 250`.
- CSV: cabeçalho e valores em inglês (`date,time,type,minutes,ml`); import aceita `,`/`;` e o JSON antigo.
- Links `?a=left|right|pump|water` inalterados.
- Chaves novas: `babylog.theme` = `{theme:'light'|'dark', until:<ms>}`, `babylog.range` = `3|5|15|30` (padrão 5).
- Tema: claro 7:00–19:59, escuro 20:00–6:59; override manual vale até a próxima troca; não usar `prefers-color-scheme`.
- Cores exatamente as da tabela do spec. Botões principais 72px; cartões 20–22px de raio.
- Fonte: `ui-rounded, "SF Pro Rounded", system-ui, -apple-system, Roboto, sans-serif`.
- Interface em PT-BR. Nenhum dado real nos testes ou no código.

## Review Focus
1. **Backup antigo (CSV `,`/`;`, JSON) ainda importa igual depois da refatoração** — teste `parseBackup` na Task 1.
2. **Override do tema feito às 6:58 expira às 7:00, não às 20:00** — teste `activeTheme` na Task 2.
3. **Mamada que começou às 23:50 e terminou depois da meia-noite** conta no dia em que começou (como hoje) — teste `sumByDay` na Task 5.
4. **Editar o tipo de pump para left** zera `ml` — teste `normalizeEntry` na Task 4.
5. **Celular sem nenhuma mamada** (lista vazia): `lastFeed` devolve `null`, gráficos desenham vazio sem `NaN` — testes nas Tasks 3 e 5.

---

### Task 1: Harness de teste e bloco de lógica

**Files:**
- Modify: `index.html` (mover `dayKey`, `parseBackup`, `entryKey`, `pad` para dentro do bloco LOGIC; nada muda de comportamento)
- Create: `tests/logic.test.mjs`

**Interfaces:**
- Produces: `tests/logic.test.mjs` exporta nada; contém `loadLogic()` que lê `index.html`, extrai o texto entre os marcadores, executa em `vm.createContext({})` e devolve o contexto com as funções globais.

- [ ] **Step 1: Write the failing test** — `parseBackup` com: (a) CSV `,` de 2 linhas → 2 entradas com `type`, `start` = `new Date(2026,11,1,14,5).getTime()`, `min:'18'`/`ml:'0'`; (b) mesmo CSV com `;` e BOM `﻿` → igual; (c) JSON `{"entries":[{type:'water',start:1,ml:250}]}` → 1 entrada; (d) cabeçalho sem `type` → lança erro.
- [ ] **Step 2: Run** `node --test tests/` — Expected: FAIL (marcadores não existem).
- [ ] **Step 3: Implement** — envolver os helpers puros existentes com os marcadores.
- [ ] **Step 4: Run** `node --test tests/` — Expected: PASS.
- [ ] **Step 5: Commit** `git add index.html tests/logic.test.mjs` · "test: harness de lógica e compatibilidade de backup".

### Task 2: Paleta e tema por horário

**Files:** Modify `index.html`, `tests/logic.test.mjs`

**Interfaces:**
- Produces (LOGIC): `autoTheme(ms) -> 'light'|'dark'`; `nextSwitch(ms) -> ms` (próximas 7:00 ou 20:00 locais, estritamente depois de `ms`); `activeTheme(override, ms) -> 'light'|'dark'` (usa `override.theme` se `ms < override.until`, senão `autoTheme`).
- Produces (DOM): `applyTheme()` — define `document.documentElement.dataset.theme`, `<meta name="color-scheme">` e `<meta name="theme-color">` (fundo do tema), e o texto do botão `#bTheme`.

- [ ] **Step 1: Tests** — `autoTheme` às 6:59→dark, 7:00→light, 19:59→light, 20:00→dark; `nextSwitch(14:00)`=20:00 do mesmo dia, `nextSwitch(21:00)`=7:00 do dia seguinte, `nextSwitch(7:00)`=20:00; `activeTheme({theme:'light',until:nextSwitch(6:58)}, 6:59)`→light e às 7:01 com override `dark` expirado→light.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** — variáveis CSS em `:root[data-theme=light]` e `[data-theme=dark]` com as cores do spec; remover o `@media(prefers-color-scheme)`; botão `#bTheme` no fim de `<main>` ("☾ Mudar para escuro · auto às 20h" / "☀ Mudar para claro · auto às 7h"); clique grava `babylog.theme = {theme: oposto, until: nextSwitch(now)}`; `applyTheme()` no carregamento, em `visibilitychange` e no `setInterval` de 60s; transição de cor 200ms desligada com `prefers-reduced-motion`.
- [ ] **Step 4: Run** — PASS; abrir no navegador e trocar o tema pelo botão.
- [ ] **Step 5: Commit** "feat: paleta rosa bebê/creme e tema noturno por horário".

### Task 3: Topo — resumo, última mamada, cronômetro

**Files:** Modify `index.html`, `tests/logic.test.mjs`

**Interfaces:**
- Consumes: `dayKey`.
- Produces (LOGIC): `todayTotals(entries, ms) -> {min, pump, water}`; `lastFeed(entries, ms) -> null | {side:'left'|'right', ago:<min desde o fim>, next:'left'|'right'}`; `fmtAgo(min) -> string` (`5`→`"5 min"`, `130`→`"2h10"`, `60`→`"1h00"`).

- [ ] **Step 1: Tests** — `lastFeed([], now)`→`null`; com left 12:00 (18 min) e water 13:00, `now`=14:28 → `{side:'left', ago:70, next:'right'}`; `todayTotals` soma só o dia de `ms`; `fmtAgo` nos três casos.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** — no topo: `h1`, cartão `.hero` com 3 colunas (`min` mamada, `ml` extraído, `ml` água), linha `#last` ("Última: **esquerdo**, há 2h10 · começar pelo direito"; oculta se `null`) que vira cronômetro quando `timer` existe ("Esquerdo · 12:34 · toque de novo para parar"); depois os 4 botões (72px). Remover o antigo cartão "Today" e o `#timerBox`.
- [ ] **Step 4: Run** — PASS; conferir no navegador com `?a=left` duas vezes.
- [ ] **Step 5: Commit** "feat: resumo do dia no topo e última mamada".

### Task 4: Folha de editar / adicionar

**Files:** Modify `index.html`, `tests/logic.test.mjs`

**Interfaces:**
- Produces (LOGIC): `normalizeEntry(e) -> e` (left/right: `ml=0`; water: `min=0`; pump: mantém ambos; números via `Number(x)||0`); `validateEntry(e) -> null | string` (mensagens PT-BR: left/right exigem `1 ≤ min ≤ 300`; pump e water exigem `ml > 0`; `start` finito).
- Produces (DOM): `openSheet(entry|null)` — `null` = novo registro com data/hora atuais.

- [ ] **Step 1: Tests** — `normalizeEntry({type:'left',min:'20',ml:90})`→`min:20, ml:0`; `validateEntry` de left com `min:0` e `min:301` → mensagem; water `ml:0` → mensagem; pump `{min:0, ml:90}` → `null`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** — `<dialog>` estilizado como folha de baixo (raio 22px no topo) com tipo (4 opções), `<input type=date>`, `<input type=time>`, minutos, ml (mostrar só os campos do tipo); Salvar (valida, normaliza, atualiza pelo `id` ou `addEntry`), Cancelar, Apagar (só ao editar; `confirm('Apagar este registro?')`). Cada linha da lista ganha "editar" no lugar do ×; botão "+ Adicionar registro" abaixo da lista.
- [ ] **Step 4: Run** — PASS; no navegador: editar hora/minutos, apagar, adicionar registro de ontem.
- [ ] **Step 5: Commit** "feat: editar, apagar com confirmação e adicionar registro".

### Task 5: Gráficos com seletor de período

**Files:** Modify `index.html`, `tests/logic.test.mjs`

**Interfaces:**
- Consumes: `dayKey`.
- Produces (LOGIC): `dayStarts(days, ms) -> number[]` (meia-noite local, mais antigo primeiro, último = hoje); `sumByDay(entries, types, field, days, ms) -> number[][]` (`[dia][tipo]`, entrada conta no dia do `start`); `feedPoints(entries, days, ms) -> {day, hour, type}[]` (só left/right, `hour` fracionária 0–24).
- Produces (DOM): `drawBars(el, series, types)`, `drawDots(el, points, days)` em SVG com `viewBox` (escala pela largura do cartão).

- [ ] **Step 1: Tests** — `dayStarts(5, now)` tem 5 itens e o último é a meia-noite de hoje; `sumByDay` com left 23:50 de ontem (30 min) conta 30 em ontem e 0 hoje; `sumByDay([],…)` só zeros; `feedPoints` ignora pump/water e dá `hour` 14.5 para 14:30.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** — seletor `3d · 5d · 15d · 30d` (lê/grava `babylog.range`, padrão 5); gráficos: "Horários das mamadas" (pontos, Y 0h embaixo/24h em cima, linhas 0/6/12/18/24, rosa=esquerdo, azul=direito), "Minutos de mamada por dia" (barras empilhadas left+right com total), "Leite extraído (ml)", "Água (ml)". Rótulos X: 3d/5d dia da semana + data; 15d/30d um rótulo a cada 5 dias. Remover o `drawChart` antigo.
- [ ] **Step 4: Run** — PASS; trocar o período no navegador com dados de teste.
- [ ] **Step 5: Commit** "feat: gráficos de horários e minutos com seletor de período".

### Task 6: Tradução, CLAUDE.md e verificação final

**Files:** Modify `index.html`, `CLAUDE.md`

- [ ] **Step 1:** Traduzir o que restar para PT-BR (seção Backup, Links das etiquetas, toasts, `lang="pt-BR"`, datas com `toLocaleDateString('pt-BR')`). CSV continua em inglês.
- [ ] **Step 2:** Atualizar `CLAUDE.md`: celular principal é Android (Chrome/Samsung Internet), iPhone secundário; idioma PT-BR decidido; tema por horário; novas chaves `babylog.theme`/`babylog.range`; testes com `node --test tests/`; backlog sem os itens feitos (2, 3, 4).
- [ ] **Step 3: Run** `node --test tests/` — PASS. No navegador, em 412×915 e 390×844, claro e escuro: todos os fluxos de "Como verificar" do spec, com dados de teste.
- [ ] **Step 4: Commit** "docs: atualizar CLAUDE.md e traduzir interface".
