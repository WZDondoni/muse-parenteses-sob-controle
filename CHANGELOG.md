# Histórico de versões

## 3.8.0 — 2026-12-11
- Na pílula minimizada, as ausências ficam coladas na luzinha de status: aberturas que faltam à esquerda dela, fechamentos que faltam à direita, como um conjunto só.

## 3.7.0 — 2026-12-11
- Símbolos que faltam passam a abraçar a luzinha vermelha, em vez de ficarem nas extremidades do botão.

## 3.6.0 — 2026-12-11
- A pílula minimizada mostra os símbolos que faltam: abertura à esquerda, fechamento à direita (parênteses, colchetes e chaves, na sequência).

## 3.5.0 — 2026-12-11
- Ocultar o painel (`Alt+B`) agora encolhe para uma pílula com 🌈 e luzinha de status (vermelha quando falta fechar algo; passar o mouse mostra o aviso; clicar expande). Sobre imagem/modal, continua sumindo por completo.

## 3.4.0 — 2026-12-11
- **Correção do deslocamento do cursor no modo rainbow.** Causa: o peso 700 da fonte variável do compositor (`optimisticAI`) renderiza mais estreito que o peso normal, acumulando desvio no espelho. O negrito passou a ser feito com sombra da mesma cor, sem mudar a largura das letras.

## 3.3.0 — 2026-12-11
- Compensação de escala do espelho (tentativa de correção do deslocamento; não era a causa).

## 3.2.0 — 2026-12-11
- Espelho copia todas as propriedades de fonte computadas, incluindo variação de fonte (tentativa de correção do deslocamento; não era a causa).

## 3.1.0 — 2026-12-11
- Versão do manifesto corrigida nos pacotes (estava congelada em 1.2.1).

## 3.0.0 — 2026-12-11
- Coloração via CSS Custom Highlight API para compositor `contenteditable`.

## 2.x — 2026-12-11
- Painel vertical de vidro estilo iOS, 3 botões de largura.
- Modo rainbow com texto interno colorido (`Alt+T`) e negrito (`Alt+H`).
- Paletas de cores no 🌈: VS Code padrão, One Dark, Dracula, Monokai.
- Painel some quando algo cobre o compositor (imagem/modal) e volta depois.
- Tooltips instantâneos com os atalhos.

## 1.x — 2026-12-11
- Primeira versão: painel de status (`✓ tudo fechado` / `⚠ feche com }])`), fechamento automático de pares e aspas, envolver seleção, numeração (`Alt+N`), quebra de linha (`Shift+Enter`), mostrar/esconder (`Alt+B`) e modo rainbow (`Alt+R`).
