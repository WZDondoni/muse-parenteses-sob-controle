# Parênteses sob controle — Muse

Extensão para Google Chrome que mantém parênteses, colchetes, chaves e aspas sob controle enquanto você digita no chat do [Muse](https://muse.ai).

Ela nasceu de um hábito real de escrita: usar parênteses (e colchetes [e chaves {dentro deles}]) para dar contexto no meio da frase — e, de vez em quando, perder o fio de quantos faltam fechar.

![ícone](icons/icon128.png)

## O que ela faz

- **Painel flutuante de vidro** (estilo iOS, com blur) ao lado do compositor, mostrando em tempo real:
  - `✓ tudo fechado`, ou
  - `⚠ feche com }])` — a sequência exata que falta fechar, na ordem certa.
- **Fechamento automático**: digitar `(`, `[`, `{`, `'` ou `"` insere o par e deixa o cursor no meio. Digitar o fechamento sobre um fechamento existente apenas avança o cursor. Backspace num par vazio apaga os dois.
  - Aspas só pareiam no início ou depois de espaço/pontuação de abertura — `d'água` não vira par.
- **Envolver seleção**: selecione um trecho e clique em `()`, `[]` ou `{}` (ou digite o símbolo de abertura) para envolver o texto.
- **Modo rainbow** (🌈 ou `Alt+R`): cada par ganha uma cor, na ordem de abertura, e o fechamento repete a cor da abertura. Aspas incluídas. Fechamento sem abertura aparece em vermelho.
  - **Texto interno colorido** (`abc` ou `Alt+T`): o conteúdo dentro do par também ganha a cor do par mais interno.
  - **Negrito** (`B` ou `Alt+H`): engrossa o texto colorido sem deslocar nada (ver "O bug do cursor" abaixo).
  - **4 paletas** ao passar o mouse sobre o 🌈: VS Code padrão, One Dark, Dracula e Monokai.
- **Numeração** (`1.` ou `Alt+N`): insere `1. ` e continua a lista com `Shift+Enter`.
- **Quebra de linha** (`↵` ou `Shift+Enter`): quebra a linha sem enviar a mensagem (`Enter` sozinho envia).
- **Minimizar** (`Alt+B`): o painel encolhe para uma pílula com o 🌈 e uma luzinha de status — verde quando está tudo fechado, vermelha quando falta algo. As ausências aparecem coladas na luzinha: **aberturas que faltam à esquerda dela, fechamentos que faltam à direita**. Clique na pílula para expandir.
- O painel **some sozinho** quando algo cobre o compositor (visualizador de imagem, modal) e volta depois.
- Preferências (rainbow, texto interno, negrito, paleta) ficam salvas no navegador.

## Como usar

A extensão roda **somente no chat do Muse** (`muse.ai`). Ao abrir uma conversa, o painel aparece no canto inferior direito, ao lado do compositor:

![Painel da extensão ao lado do compositor, com texto colorido em modo rainbow](docs/painel.png)

- **Digite normalmente.** O topo do painel mostra se está tudo fechado ou a sequência exata que falta fechar.
- **Passe o mouse sobre qualquer botão** para ver, na hora, o que ele faz e o atalho dele — por exemplo, sobre o `↵` aparece “quebra de linha — atalho Shift+Enter”, e sobre o `1.` aparece o atalho da numeração.
- **Passe o mouse sobre o 🌈** para abrir o menu de paletas de cores (VS Code padrão, One Dark, Dracula, Monokai) e clique numa paleta para aplicá-la.
- **Clique nos botões** `()`, `[]`, `{}` para inserir o par ou envolver o texto selecionado; `abc` colore o texto interno; `B` engrossa o texto colorido.
- **Minimize com `Alt+B`** quando quiser a tela limpa. Fica só a pílula com o 🌈 e a luzinha de status; as ausências aparecem coladas na luzinha — abertura que falta à esquerda dela, fechamento que falta à direita:

![Painel minimizado: luzinha vermelha com os símbolos que faltam ao lado](docs/minimizado.png)

- **Passe o mouse sobre a pílula minimizada** para ver o aviso completo (por exemplo, “feche com ])”), e **clique nela** para expandir o painel de volta.

## Atalhos

| Atalho | Ação |
| --- | --- |
| `Alt+B` | Minimiza / expande o painel |
| `Alt+R` | Liga / desliga o modo rainbow |
| `Alt+T` | Colore também o texto interno |
| `Alt+H` | Negrito do texto colorido |
| `Alt+N` | Numeração |
| `Shift+Enter` | Quebra de linha (ou próximo item da lista) |

## Instalação (modo desenvolvedor)

1. Baixe ou clone este repositório e descompacte numa pasta fixa.
2. Abra `chrome://extensions` no Chrome.
3. Ative o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e selecione a pasta do projeto.
5. Abra o chat do Muse e aperte `F5` na aba.

> Ao atualizar: remova a versão antiga em `chrome://extensions`, carregue a nova pasta e aperte `F5` na aba do chat — recarregar a extensão não troca o código já rodando numa aba aberta. Confira o número da versão na tela de extensões para ter certeza de qual está ativa.

Funciona no Chrome de desktop. Não funciona no celular.

## Como funciona por dentro

Um único `content.js`, sem dependências, injetado nas páginas `muse.ai`.

- O compositor do Muse é um `<textarea>`. Para colorir o texto sem alterar o que será enviado, a extensão usa um **espelho**: um `div` fixo sobre a caixa, com os mesmos estilos computados (fonte, tamanho, espaçamento, variação de fonte), desenhando o texto colorido, enquanto o texto real fica transparente e o cursor continua sendo o da caixa.
- Se o compositor for `contenteditable`, a coloração usa a **CSS Custom Highlight API**, sem tocar no DOM do editor.
- O balanceamento é calculado a cada tecla com uma pilha: aberturas empilham, fechamentos desempilham; o que sobra na pilha é a sequência que falta fechar, e fechamentos órfãos indicam as aberturas que faltam.

## O bug do cursor (e a lição)

Durante o desenvolvimento, com o rainbow ligado, o texto colorido renderizava um pouco mais estreito que o texto real, e o cursor parecia deslocado para a direita do último caractere — pior a cada nível de aninhamento.

Foram várias hipóteses descartadas com teste: zoom da página, escala do espelho, métricas de fonte medidas em canvas, API de highlights. A medição decisiva, feita no DevTools da página real, mostrou espelho e caixa **idênticos** — mesma largura, posição, fonte, tamanho e variação. Sobrou um suspeito: o **negrito**. A fonte do compositor (`optimisticAI`, uma fonte variável) renderiza o peso 700 **mais estreito** que o peso normal. Cada letra colorida em negrito ocupava menos espaço, e o desvio acumulava.

A correção: nada no espelho usa negrito de verdade. O botão **B** engrossa com uma sombra da mesma cor (`text-shadow`), que não muda a largura de nenhuma letra. Mesmo peso do texto real, mesma largura, cursor no lugar — mesmo com dezenas de níveis de aninhamento.

## Estrutura

```
manifest.json   Manifesto da extensão (Manifest V3)
content.js      Toda a lógica: painel, rainbow, atalhos, espelho
icons/          Ícones 16, 32, 48 e 128 px
README.md       Este arquivo
CHANGELOG.md    Histórico de versões
LICENSE         Licença MIT
```

## Licença

MIT — veja [LICENSE](LICENSE).
