# Baby Log

Registo de amamentação num único ficheiro (`index.html`), sem servidor nem contas.
Os dados ficam no browser do telemóvel (localStorage) e há cópia de segurança em CSV.

## Correr localmente
Abrir `index.html` no browser, ou `python3 -m http.server 8000` e ir a http://localhost:8000

## Publicar
Repositório público no GitHub com GitHub Pages ligado (Settings > Pages > branch `main`, `/ (root)`).
O repositório só tem código, nunca dados.

## Dados iniciais
`data/babylog-starter.csv` (ignorado pelo git) tem as mamadas importadas da conversa de WhatsApp.
Importar uma vez na app: Backup > Import.
