# Baby Log: cronômetro em tela cheia

Data: 2026-12-13 · Estado: aguardando aprovação

## Intenção
Durante a mamada o celular fica apoiado e à vista. O cronômetro atual (texto de 20 px na linha "Última")
é pequeno demais para ler de relance com a bebê no colo. Ao iniciar uma mamada, a tela passa a mostrar
um cronômetro grande e redondo, com um bebê animado, e não apaga enquanto a mamada dura.

## Objetivos
1. Tela cheia escura ("opaca") com anel grande, tempo grande e hora de início.
2. O anel enche até a duração média das últimas mamadas daquele peito ("quanto falta").
3. Bebê fofo centralizado logo abaixo do anel, "respirando"; corações sobem do bebê para dentro do anel.
4. A tela do celular não apaga enquanto a tela cheia estiver aberta.
5. Ações na zona do polegar: Parar e salvar, Trocar de lado, Cancelar; seta para minimizar.

## Fora do escopo
- Notificação, tela de bloqueio, cronômetro "vivo" fora da página (o celular fica à vista; uma página web
  não consegue um cronômetro contando na tela de bloqueio, e a notificação fixa exigiria um segundo arquivo
  e permissão de notificações).
- Aplicativo nativo.

## Anti-objetivos
- Tela clara ou muito brilhante de madrugada.
- Perder ou duplicar a mamada em curso (o cronômetro continua sendo `babylog.timer`).
- Parar a mamada por um toque acidental na tela.
- Gastar bateria com a tela acesa depois de a mamada acabar.

## Restrições
- Tudo no `index.html`, JS puro, sem bibliotecas nem imagens externas (bebê e coração em SVG desenhado à mão).
- Dados e chaves de `localStorage` inalterados; links NFC `?a=left|right` continuam a iniciar/parar.
- Android (Chrome / Samsung Internet) é o principal; iPhone continua a funcionar.

## Abordagens consideradas
1. **Escolhida: janela de tela cheia na própria página + manter a tela acesa (Wake Lock do navegador).**
   Simples, sem permissão, um arquivo; cobre o caso real (celular à vista).
2. Página + notificação fixa "Mamada esquerda desde 14:05" via service worker. Aparece na tela de bloqueio,
   mas não conta os segundos, pede permissão e um segundo arquivo. Descartada: o celular fica à vista.
3. Aplicativo nativo com cronômetro na tela de bloqueio. Outro projeto. Descartada.

## Decisões
Mockup aprovado: `.superpowers/brainstorm/1381-1797193522/content/cronometro-tela-cheia-v6.html` (local, não versionado).

### Quando abre e fecha
- Abre ao iniciar uma mamada (botão ou etiqueta NFC) e ao abrir o app com uma mamada em andamento.
- **Parar e salvar**: grava a mamada (mesmo caminho de hoje) e fecha.
- **Trocar p/ direito / p/ esquerdo**: grava o lado atual e inicia o outro; a tela continua aberta.
- **Cancelar**: para sem gravar (o "Cancelar" que já existe) e fecha.
- **Seta (⌄) no canto de cima**: minimiza; o app mostra a linha pequena do cronômetro, e tocar nela reabre a tela cheia.
- Tocar na etiqueta NFC do mesmo lado com a tela aberta para e salva, como hoje.
- Tocar no anel ou no fundo não faz nada (evita parar por engano).

### Tela acesa
- Pede ao navegador para não apagar a tela enquanto a janela está aberta; libera ao fechar ou minimizar.
- Volta a pedir quando a página volta a ficar visível (o navegador solta o pedido ao trocar de app).
- Se o navegador não suportar, a tela cheia funciona na mesma, só sem manter a tela acesa.

### Visual (do mockup)
- Topo: nome do lado ("Peito esquerdo") na cor do lado; seta de minimizar no canto direito.
- Centro: anel (traço grosso, ponta arredondada, começa às 12h) com o tempo `mm:ss` grande (~76 px)
  e por baixo "média 15 min · desde 02:41".
- Bebê centralizado logo abaixo do anel; botões na parte de baixo: "Parar e salvar" grande (72 px),
  e lado a lado "Trocar p/ …" (na cor do outro lado) e "Cancelar".
- Noite: fundo `#1A1316` (mais escuro que o app), texto `#F2E4DE`, anel `#E79AAE` sobre `#3A2D32`,
  pele do bebê `#E8C3AE`, bochechas e corações `#E79AAE`.
- Dia: fundo `#F7EEE6`, texto `#3D2B33`, anel `#EE9FB2` sobre `#F1E5DC`, pele `#F6D9C6`, corações `#E58AA1`,
  "Parar e salvar" `#B9546F` com texto branco.
- Para o direito, a cor de destaque do anel e do título é a do direito (azul) em vez do rosa.

### Anel até a média
- Média = duração média das **últimas 10 mamadas do mesmo lado**.
- Com menos de 3 mamadas desse lado: o anel usa 15 min e o texto mostra só "desde 02:41".
- Passou da média: anel cheio, o tempo continua a contar.

### Animação
- Bebê: cresce e volta (escala 1 → 1,06) num ciclo de ~3,2 s.
- Corações: um a cada ~1,6 s sai do bebê e sobe até o meio do anel, crescendo e desaparecendo (~4,8 s cada);
  no máximo três ao mesmo tempo.
- Com "reduzir animações" ligado no celular, tudo parado e sem corações.

## Escolhas deixadas para quem implementa
- A média como função pura no bloco LOGIC (ex.: `avgFeed(entries, side)` → minutos ou `null`), com teste.
- Tamanhos em relação à largura (anel ~82% da largura, até ~340 px) para servir em 390 e 412 px.
- O anel atualiza no mesmo ritmo de 1 s do cronômetro atual.
- Texto da seta para leitores de tela: "Minimizar".

## Como verificar
`node --test tests/`; no navegador em 412×915 e 390×844, claro e escuro: iniciar pelo botão e por `?a=left`,
minimizar e reabrir, trocar de lado, cancelar, parar e salvar, recarregar com mamada em andamento,
anel com e sem histórico, animação parada com "reduzir animações".
