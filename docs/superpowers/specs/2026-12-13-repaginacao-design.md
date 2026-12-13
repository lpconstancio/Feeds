# Baby Log: repaginação visual, tema por horário, edição e novos gráficos

Data: 2026-12-13 · Estado: aprovado

## Intenção

O app registra as mamadas da bebê e fica num **único celular Android** (tela grande, Chrome / Samsung Internet).
É de propósito que não exista banco de dados nem sincronização: um celular, `localStorage`, backup em CSV.

Esta mudança quer:
- um visual mais moderno e bonito, em **rosa bebê + creme**;
- um **modo noturno** confortável para as mamadas da madrugada (tela que não ofusca e não acorda a bebê);
- poder **corrigir** um registro errado e **lançar à mão** um registro esquecido;
- ver de relance o **resumo do dia** e perceber se os **horários das mamadas estão se firmando**.

## Objetivos
1. Nova paleta clara (rosa bebê + creme) e noturna (Cacau rosado), aprovadas nos mockups.
2. Tema automático por horário, com botão de troca no fim da página.
3. Resumo do dia no topo: minutos de mamada, ml extraídos, ml de água.
4. Editar qualquer registro; apagar passa a ter confirmação.
5. Adicionar registro à mão, em qualquer data e hora.
6. Gráfico de pontos dos horários das mamadas.
7. Gráfico de minutos totais por dia, com seletor 3d / 5d / 15d / 30d.
8. Interface em português do Brasil.

## Fora do escopo (não fazer agora)
- Banco de dados, contas, sincronização entre celulares.
- Tipo "biberão/mamadeira" e contagem de fraldas (continuam no backlog).
- Notificações, PWA instalável, service worker.

## Anti-objetivos (seria falha mesmo funcionando)
- Perder ou alterar dados que já estão no celular dela.
- Quebrar backups antigos (CSV ou JSON) ou os links das etiquetas NFC já gravadas.
- Tela clara de repente às 3h da manhã.
- Adicionar bibliotecas, fontes externas ou passo de build.

## Restrições
- Um único `index.html` (HTML + CSS + JS puro), sem dependências (regra do `CLAUDE.md`).
- Repositório público: nenhum dado real, nome ou texto pessoal no código.
- Navegador principal: Chrome / Samsung Internet no Android. Continuar funcionando no Safari do iPhone.
- **Compatibilidade de dados, sem migração:**
  - chaves `babylog.entries` e `babylog.timer` e o formato `{id, type, start, min, ml}` não mudam;
  - `type` continua `left | right | pump | water`;
  - `WATER_ML = 250`;
  - CSV continua com cabeçalho e valores em inglês (`date,time,type,minutes,ml`), para os backups existentes
    continuarem a importar; só a interface é traduzida;
  - links `?a=left|right|pump|water` continuam iguais.

## Abordagens consideradas
1. **Escolhida: tudo no `index.html`, JS puro, gráficos em SVG desenhado à mão.** Segue o que o app já faz,
   sem dependências, fácil de ler e aprender.
2. Biblioteca de gráficos (ex.: Chart.js) — gráficos prontos com tooltips, mas traz dependência externa,
   contra a regra do projeto. Descartada.
3. Dividir em vários arquivos (CSS/JS separados) ou usar framework — organização "moderna", mas acrescenta
   peças sem ganho num app deste tamanho. Descartada.

## Decisões (do dono do projeto)

### Paleta
Cores aprovadas nos mockups (`.superpowers/brainstorm/.../paleta-v2-proporcoes.html`):

| Papel | Claro (rosa bebê + creme) | Noturno (Cacau rosado) |
|---|---|---|
| Fundo | `#FBF6EE` | `#221A1D` |
| Cartão / lista | `#FFFDF9` (borda `#F1E5DC`) | `#2C2226` (divisor `#3A2D32`) |
| Texto | `#3D2B33` | `#F2E4DE` |
| Texto suave | `#9A7F89` | `#B49AA3` |
| Resumo (fundo) | `#F6D3DC` | `#3A272E` |
| Destaque rosa (texto) | `#C9627E` | `#E79AAE` |
| Esquerdo (botão / texto) | `#EE9FB2` / `#3D2B33` | `#8E4D60` / `#FBE9EE` |
| Direito | `#A9C4E2` / `#2B3440` | `#43607E` / `#E6EEF7` |
| Leite extraído | `#CDBDE8` / `#352E45` | `#5E4F80` / `#EEE8FA` |
| Água | `#B9DCD2` / `#27403A` | `#3E6A60` / `#E3F3EE` |
| Botão de tema (fundo / texto) | `#F3E9DF` / `#7A6470` | `#2C2226` / `#B49AA3` |
| Pontos/legendas nos gráficos (noturno) | — | esquerdo `#E79AAE`, direito `#7FA6CF`, extraído `#B3A3DD`, água `#7FC1B0` |

Estilo: cantos bem arredondados (cartões 20–22px, botões 20px), botões principais com 72px de altura,
fonte do sistema arredondada quando existir: `ui-rounded, "SF Pro Rounded", system-ui, -apple-system, Roboto, sans-serif`.

### Tema
- Automático: **claro das 7:00 às 19:59, escuro das 20:00 às 6:59**, pela hora do celular.
- Botão no fim da página ("☾ Mudar para escuro · auto às 20h" / "☀ Mudar para claro · auto às 7h").
- A escolha manual **vale até a próxima troca automática** (7h ou 20h) e depois volta ao automático.
- O tema é reavaliado ao abrir a página, ao voltar para ela e a cada minuto.
- O tema **não** segue mais `prefers-color-scheme` do sistema.
- Declarar `<meta name="color-scheme">` coerente com o tema ativo e atualizar `theme-color`, para o modo escuro
  forçado do Samsung Internet / Chrome não recolorir a página.

### Topo da página (nesta ordem)
1. Título "Baby Log".
2. **Resumo do dia**: três números lado a lado — `min` de mamada (esquerdo + direito), `ml` extraído, `ml` de água.
3. Linha **"Última: esquerdo, há 2h10 · começar pelo direito"**; enquanto uma mamada corre, mostra o cronômetro
   ("Esquerdo · 12:34 · toque de novo para parar") no lugar.
4. Os quatro botões grandes (Peito esquerdo, Peito direito, Leite extraído, + Água).

### Lista do dia, edição e registro manual
- Cada linha tem **"editar"**, que abre uma folha de baixo para cima com: tipo, data, hora, minutos, ml.
  - Esquerdo/direito: minutos. Extraído: minutos (opcional) e ml. Água: ml.
  - Botões: Salvar, Cancelar, **Apagar** (pede confirmação).
- O × de apagar direto deixa de existir.
- Abaixo da lista, **"+ Adicionar registro"** abre a mesma folha em branco, com data e hora atuais preenchidas.

### Gráficos
- Um seletor **3d · 5d · 15d · 30d** no topo da seção vale para todos os gráficos.
- **Horários das mamadas** (pontos): eixo X = dias do período, eixo Y = hora do dia (0h embaixo, 24h em cima,
  linhas em 0/6/12/18/24h). Um ponto por mamada no horário de início; rosa = esquerdo, azul = direito.
- **Minutos de mamada por dia**: barras empilhadas esquerdo + direito, total em cima.
- **Leite extraído (ml)** e **Água (ml)** por dia: continuam, seguindo o mesmo seletor.

### Idioma
Interface em português do Brasil (textos, datas, dias da semana).

## Escolhas deixadas para quem implementa (marcadas como chamada minha)
- Seletor de período começa em **5d** e lembra a última escolha (`localStorage`, chave nova `babylog.range`).
- "Há quanto tempo" conta a partir do **fim** da última mamada (início + minutos). "Começar pelo" = lado oposto
  ao da última mamada. Sem nenhuma mamada, a linha não aparece.
- Confirmação de apagar com o `confirm()` nativo do navegador (o mais simples, funciona nos dois celulares).
- Validação da folha: minutos de 1 a 300 nas mamadas; ml > 0 em extraído e água; data/hora obrigatórias.
  Registros no futuro são aceitos (não há motivo para bloquear).
- Editar o tipo de um registro é permitido; campos que não se aplicam ao novo tipo vão para 0.
- Rótulos do eixo X: em 3d/5d, dia da semana + data; em 15d/30d, só alguns rótulos para não amontoar.
- A chave do override manual do tema: `babylog.theme` = `{theme, until}` (timestamp da próxima troca).
- Animações curtas (150–250ms) só na folha de edição e na troca de tema, respeitando `prefers-reduced-motion`.
- Atualizar o `CLAUDE.md`: celular principal é Android; idioma decidido; backlog atualizado.

## Como verificar
Fluxos do `CLAUDE.md` mais os novos: `?a=left` duas vezes; extraído; água; editar (mudar hora e minutos);
apagar com confirmação; adicionar registro de ontem; seletor 3/5/15/30 em todos os gráficos;
tema às 19:59 e às 20:00 (simulando a hora) e o override manual voltando ao automático;
export seguido de import de um backup antigo (dados de teste, nunca reais); viewport de 412×915 (S24 Ultra)
e 390×844 (iPhone).
