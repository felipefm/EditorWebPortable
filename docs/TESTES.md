# Testes automatizados

Este documento explica como os testes do Editor Portable funcionam, como rodá-los, como o projeto decide quais testes rodar depois de uma alteração e como escrever testes novos.

## Sumário

- [Visão geral](#visão-geral)
- [Instalação](#instalação)
- [Comandos](#comandos)
- [Testar só o que mudou](#testar-só-o-que-mudou)
- [Verificação no GitHub](#verificação-no-github)
- [Lista de testes por área](#lista-de-testes-por-área)
- [Como os testes funcionam por dentro](#como-os-testes-funcionam-por-dentro)
- [Escrevendo um teste novo](#escrevendo-um-teste-novo)
- [Criando uma área nova](#criando-uma-área-nova)
- [Quando um teste falha](#quando-um-teste-falha)
- [Solução de problemas](#solução-de-problemas)
- [Limitações](#limitações)

## Visão geral

Os testes usam o [Playwright](https://playwright.dev). Cada teste abre o editor num navegador de verdade (o Microsoft Edge instalado no Windows), clica, digita e confere o resultado na tela, do mesmo jeito que uma pessoa faria.

São **426 testes** em **14 áreas**, um arquivo por área. Eles rodam em dois navegadores: o **Microsoft Edge** (projeto `desktop`) e o **Firefox** (projeto `firefox`, o mesmo motor do Zen Browser e do LibreWolf). Os testes de celular rodam só no Edge; os da API do servidor homelab também, porque não dependem do navegador. Ao todo são cerca de 800 execuções, e a suíte completa leva uns 8 minutos num computador de mesa.

| Área | Arquivo | Testes | O que cobre |
| --- | --- | --- | --- |
| geral | `geral.spec.js` | 13 | Carregamento sem erros, abrir direto do disco sem internet, barra lateral, paleta de comandos, rodapé, versão, máquina de escrever |
| abas | `abas.spec.js` | 15 | Criar, trocar e fechar abas, indicador de não salvo, diálogo de confirmação, troca de linguagem, rolar a barra com a roda do mouse, menu do botão direito |
| arquivos | `arquivos.spec.js` | 19 | Abrir, salvar, salvar como, detecção de linguagem, modo "Baixar" dos navegadores sem gravação direta |
| markdown | `markdown.spec.js` | 58 | Barra e **todos os atalhos** de formatação, envolver a seleção com aspas e parênteses, linha horizontal, preview, segurança do preview, modos de visualização |
| visual | `visual.spec.js` | 94 | Modo Visual (Milkdown): edição formatada, texto parado ao clicar e selecionar, **todos os atalhos**, cursor pronto para digitar, listas no Markdown padrão, fechamento automático de ( [ {, documento novo em Markdown e Visual, linha horizontal visível, envolver a seleção, botão + da margem sem a alça de arrastar, sincronia com o Markdown, preservação do estilo, salvar, abas, falha ao carregar o Milkdown, máquina de escrever |
| imagens | `imagens.spec.js` | 23 | Imagens preservadas no modo Visual, diálogo "Inserir imagem" (link e arquivo), item Imagem do menu `/`, redução de tamanho, colar e soltar imagens |
| mapa | `mapa.spec.js` | 13 | Minimapa do Monaco (Editor e Dividido) e o desenhado no modo Visual: botão Mapa, escolha lembrada, clicar e arrastar para rolar, atualização ao digitar |
| pastas | `pastas.spec.js` | 86 | Painel de pastas, com a pasta do navegador (Edge) e com a do servidor homelab (Edge e Firefox): abrir pasta, árvore, abrir e salvar arquivos, criar, renomear, mover e excluir, teclado, menu, caminho do arquivo na aba e copiar caminho, permissão, restaurar ao recarregar, largura, aviso no Firefox; no homelab, também senha, documento novo, conflito e lixeira |
| textos | `textos.spec.js` | 33 | Textos rápidos: criar, editar, apagar, validar, copiar, inserir (Editor e Visual), {data}, {hora} e {cursor}, abreviação + Tab, **todos os atalhos** Alt+número, busca, ordem fixa, contagem de uso, recarregar, exportar e importar |
| homelab | `homelab.spec.js` | 11 | API do servidor homelab: caminhos fora da pasta, links, origem, endereço (DNS rebinding), senha, tamanho, conflito, lixeira e cópias |
| atalhos | `atalhos.spec.js` | 26 | Atalhos gerais (salvar, salvar como, abrir, nova aba, formatador JSON) em cada modo, com o foco dentro e fora do texto |
| json | `json.spec.js` | 13 | Formatar, compactar, indentação, erros com linha e coluna, copiar, abrir em aba, largura dos painéis |
| sessao | `sessao.spec.js` | 10 | Sessão restaurada, painel de backup, exportar e importar |
| celular | `celular.spec.js` | 12 | Layout em tela de 390 × 844, inclusive o painel de pastas da versão homelab e o de textos rápidos |

Tudo fica na pasta `tests/`, separada do site. O Cloudflare publica só a pasta `public/`, então os testes nunca vão para o ar.

```
tests/
  geral.spec.js        ┐
  abas.spec.js         │
  arquivos.spec.js     │  um arquivo de teste por área
  markdown.spec.js     │
  visual.spec.js       │
  imagens.spec.js      │
  mapa.spec.js         │
  pastas.spec.js       │
  textos.spec.js       │
  homelab.spec.js      │
  atalhos.spec.js      │
  json.spec.js         │
  sessao.spec.js       │
  celular.spec.js      ┘
  utilidades.js        funções compartilhadas pelos testes
  homelab.js           liga o servidor homelab numa pasta temporária, para cada teste
  alterados.js         descobre o que mudou e roda só as áreas afetadas
  servidor.js          servidor local que serve public/ durante os testes
  playwright.config.js configuração (navegador, telas, relatório)
  package.json         comandos npm
.github/workflows/
  testes-e-publicacao.yml  roda os testes no GitHub e publica no Cloudflare
.githooks/
  pre-push             opcional: roda os testes no computador antes do push
```

## Instalação

Precisa de [Node.js](https://nodejs.org) e do Microsoft Edge (já vem no Windows). O Firefox de testes é baixado pelo próprio Playwright. Na primeira vez:

```bash
cd tests
npm install
```

Esse comando instala o Playwright e baixa o Firefox de testes.

Depois da instalação, os testes não precisam de internet: o editor e as bibliotecas dele (em `public/vendor/`) são servidos pelo próprio servidor de testes.

## Comandos

Todos são executados dentro da pasta `tests/`.

| Comando | O que faz |
| --- | --- |
| `npm run test:alterado` | Roda só os testes das áreas que você alterou (alterações ainda não commitadas) |
| `npm run test:alterado -- HEAD~1` | Roda os testes das áreas alteradas no último commit |
| `npm run test:alterado -- --listar` | Mostra quais áreas seriam testadas, sem rodar |
| `npm test` | Roda todos os testes |
| `npm run test:geral` | Só a área geral |
| `npm run test:abas` | Só abas |
| `npm run test:arquivos` | Só arquivos |
| `npm run test:markdown` | Só Markdown |
| `npm run test:visual` | Só o modo Visual |
| `npm run test:imagens` | Só imagens |
| `npm run test:mapa` | Só o minimapa |
| `npm run test:pastas` | Só o painel de pastas |
| `npm run test:textos` | Só os textos rápidos |
| `npm run test:homelab` | Só a API do servidor homelab |
| `npm run test:atalhos` | Só os atalhos gerais em todos os modos |
| `npm run test:firefox` | Todos os testes, só no Firefox |
| `npm run test:json` | Só o formatador JSON |
| `npm run test:sessao` | Só sessão e backup |
| `npm run test:celular` | Só o layout de celular |
| `npm run test:assistir` | Roda com o navegador aberto, para acompanhar o que o teste faz |
| `npm run test:relatorio` | Abre o relatório da última execução |

Para rodar um único teste pelo nome:

```bash
npx playwright test -g "fechar a última aba"
```

Para usar o Chrome em vez do Edge:

```bash
NAVEGADOR=chrome npm test
```

## Testar só o que mudou

O comando `npm run test:alterado` evita rodar a suíte inteira a cada alteração. Ele:

1. Lê o `git diff` para saber quais linhas mudaram em `public/` e `tests/`.
2. Descobre a **área** de cada linha alterada.
3. Roda só os testes dessas áreas, sempre junto com a área **geral**, que é rápida e pega erros de carregamento.

Exemplo real: uma mudança na função `transformarCitacaoMarkdown` mostra isto e roda 31 testes em vez de 77:

```
O que mudou:
  - editor.js: transformarCitacaoMarkdown() → markdown

Áreas a testar: geral, markdown
```

### Como a área é escolhida

**`public/editor.js`:** pela função onde a linha mudou. O nome da função é comparado com palavras-chave:

| Se o nome tiver… | Área |
| --- | --- |
| `textorapido`, `textosrapidos`, `painelTextos`, `abreviacao` (no HTML e no CSS, `textos-` e `texto-`) | textos |
| `json` | json |
| `visual`, `milkdown`, `crepe`, `atualizarPreviewMarkdown`, `aplicarModoPreview` | visual |
| `imagem`, `image`, `img` | imagens |
| `mapa`, `minimap` | mapa |
| `markers` | abas |
| `pasta`, `arvore`, `directory` | pastas |
| `servidor` | pastas e homelab |
| `atalho`, `keydown`, `keybinding` | atalhos |
| `envolver` | markdown e visual |
| `markdown`, `preview`, `modo`, `marcacao`, `citacao`, `tarefas`, `numerada`, `negrito`, `italico`, `tachado`, `horizontal` | markdown |
| `sessao`, `backup`, `persist`, `navegador`, `indexeddb`, `instantaneo`, `importar`, `exportar` | sessao |
| `arquivo`, `salvar`, `salvo`, `baixar`, `download`, `gravacao`, `sugerido`, `carregar`, `manipulador` | arquivos |
| `aba`, `documento`, `semtitulo`, `modificac`, `dialogo`, `confirmar`, `linguagem` | abas |
| `topo`, `trilho`, `rodape`, `paleta`, `falha`, `visualizacao`, `cursor`, `cabecalho` | geral |

Alguns exemplos:

| Função alterada | Áreas testadas |
| --- | --- |
| `formatarJson` | json |
| `aplicarMarcacaoMarkdown` | markdown |
| `gravarSessaoNoArquivo` | sessao + arquivos |
| `fecharDocumento` | abas |
| `atualizarRodape` | geral |

Uma função pode cair em mais de uma área, e então todas rodam. Funções auxiliares cujo nome não diz a área (por exemplo, `obterLinhasSelecionadas`, que só é usada pelo Markdown) estão listadas à mão em `funcoesConhecidas`, dentro de `tests/alterados.js`.

Se a linha alterada estiver **fora de uma função** (por exemplo, no bloco de inicialização, onde os botões são ligados), a área é escolhida pelo **texto da linha**. Uma linha com `botaoFormatarJson.addEventListener` cai em json.

**`public/index.html` e `public/editor.css`:** pelo texto da linha alterada, que normalmente contém ids e classes como `#json-erro`, `.aba`, `#painel-sessao` ou `data-md`. Mudanças no CSS dentro de um bloco `@media` também rodam os testes de **celular**.

**`servidor/` e `tests/homelab.js`:** rodam as áreas **homelab** e **pastas**.

**`public/vendor/` e `ferramentas/`** (as bibliotecas): rodam **todos** os testes. Os arquivos de `public/vendor/` ficam fora do diff linha a linha, porque são enormes e minificados.

**`tests/`:**
- Um arquivo `*.spec.js` alterado roda a própria área.
- `utilidades.js`, `servidor.js`, `playwright.config.js`, `package.json` ou `package-lock.json` rodam **todos** os testes, porque afetam todas as áreas.

**Em caso de dúvida, roda tudo.** Se nenhuma regra reconhece a alteração, o comando roda a suíte inteira. Como a identificação é feita por palavras-chave, às vezes ele roda uma área a mais do que o necessário. A regra é nunca rodar a menos.

Mudanças fora de `public/` e `tests/` (por exemplo, só no README) não rodam testes.

## Verificação no GitHub

Os testes rodam nos servidores do GitHub (GitHub Actions), de graça porque o repositório é público. Nada roda no seu computador, e o `git push` termina na hora. O arquivo é `.github/workflows/testes-e-publicacao.yml`:

```
git push (main)
  └─ GitHub Actions, numa máquina Windows
       ├─ testes: node tests/alterados.js <commit anterior>..<commit novo>
       │    ├─ passaram → publicar: wrangler deploy → site no ar
       │    └─ falhou   → nada é publicado, e o GitHub avisa por e-mail
```

Detalhes:

- **Onde ver:** na aba **Actions** do repositório no GitHub. Cada push aparece com ✓ (publicado) ou ✗ (teste falhou, não publicado).
- **Quanto demora:** a máquina do GitHub é mais lenta que um computador de mesa. Um push que muda uma área leva poucos minutos; um que roda tudo, uns 15 minutos. O site só muda depois disso.
- **Quando um teste falha:** o relatório completo, com prints e traces, fica em **Actions → (o push) → Artifacts → relatorio-dos-testes**, por 14 dias. Baixe, descompacte e abra com `npx playwright show-report relatorio` ou `npx playwright show-trace resultados/<pasta>/trace.zip`.
- **Rodar tudo de novo:** em **Actions → Testes e publicação → Run workflow**, roda todos os testes e publica se passarem. Serve, por exemplo, para republicar depois de uma falha de rede.
- **Uma publicação por vez:** pushes seguidos entram numa fila, na ordem em que chegaram.
- **Segredos:** a publicação usa `CLOUDFLARE_API_TOKEN` (token do Cloudflare com o modelo *Edit Cloudflare Workers*) e `CLOUDFLARE_ACCOUNT_ID`, guardados em **Settings → Secrets and variables → Actions** no GitHub. A publicação automática do próprio Cloudflare (Workers Builds) fica desligada, senão ela publicaria sem esperar os testes.

### Verificação opcional no computador

O script `.githooks/pre-push` faz a mesma verificação no seu computador, antes do push, e cancela o push se algum teste falhar. Ele vem desligado, porque usa bastante o processador durante alguns minutos. Para ligar neste computador:

```bash
git config core.hooksPath .githooks
```

Para desligar: `git config --unset core.hooksPath`. Com ele ligado, `git push --no-verify` envia sem testar.

## Lista de testes por área

### geral (13)

- carrega sem erros e mostra a interface principal
- abre direto do disco (`file://`), com o Monaco e o modo Visual, sem pedir nada à internet
- barra lateral alterna entre documentos, JSON e atalhos
- Ctrl+Alt+J abre o formatador JSON
- botão de busca abre a paleta de comandos
- rodapé mostra caracteres, cursor, linguagem e quebra de linha
- rodapé esconde dados do documento no formatador JSON (a versão continua visível)
- rodapé mostra a versão mais recente do CHANGELOG

Máquina de escrever (linha do cursor no meio, modo Editor):

- digitar e usar Enter mantém a linha no meio, inclusive no fim do documento
- setas e Page Down mantêm a linha no meio
- numa linha longa quebrada em várias, a parte onde se digita fica no meio
- no começo do documento o texto não rola
- clicar não rola o texto; digitar em seguida centraliza

### abas (12)

- botão + cria uma nova aba ativa
- botão Novo do topo também cria uma aba
- Ctrl+Alt+N cria uma nova aba
- editar marca a aba e o rodapé como não salvos
- clicar numa aba troca o documento exibido
- fechar aba sem alterações não pede confirmação
- fechar aba modificada pede confirmação; cancelar mantém a aba
- fechar aba modificada e confirmar remove a aba
- fechar a última aba cria uma aba vazia
- trocar a linguagem atualiza a sigla da aba
- trocar de JavaScript para Markdown logo depois de abrir não deixa o texto marcado como erro
- voltar para JavaScript volta a mostrar os erros

### arquivos (19)

Com gravação direta (Chrome, Edge):

- abrir `notas.md`, `dados.json`, `estilo.css`, `pagina.html`, `script.ts` e `leia.txt` detecta a linguagem certa (6 testes)
- sem a API de arquivos, salvar baixa uma cópia com o nome informado
- com a API de arquivos, salvar um documento novo grava e limpa o indicador
- nome sugerido para documento novo usa a extensão da linguagem
- com gravação direta o botão continua "Salvar" e não há aviso
- arquivo aberto é salvo no mesmo arquivo com Ctrl+S
- Salvar como grava com o nome sugerido

Sem gravação direta (Firefox, Zen, Safari, celular):

- botão vira "Baixar" e o aviso explica o motivo
- "Entendi" esconde o aviso, que não volta depois de recarregar
- primeiro download pergunta o nome; os seguintes reaproveitam sem perguntar
- arquivo aberto é baixado com o próprio nome, sem perguntar
- "Baixar com outro nome" sempre pergunta e renomeia a aba
- Ctrl+S não baixa nada e confirma o salvamento no navegador
- cancelar a pergunta do nome não baixa nada

### markdown (58)

- barra de formatação só aparece em documentos Markdown
- botão de negrito aplica e remove a marcação
- Ctrl+B aplica negrito
- itálico, tachado e código inline: pelo botão e pelo atalho (6 testes)
- link transforma a seleção e seleciona a URL
- H1, H2, H3, lista, lista numerada, lista de tarefas e citação aplicam e removem o formato da linha (7 testes)
- linha horizontal no meio do texto, numa linha vazia e no fim do documento insere `---` com as linhas em branco certas (3 testes)
- linha horizontal do preview tem 2 px, bem visível
- `---` colado no texto vira título; com linha em branco vira linha
- **cada atalho de linha** (`Ctrl+1` a `6`, `Ctrl+Shift+1`, `2` e `6`, `Ctrl+Shift+7`, `8`, `9` e `Q`) aplica e remove o formato (13 testes)
- `Alt+Shift+5` aplica tachado; `Ctrl+K` cria link
- digitar `"` `'` `(` `[` `{` `` ` `` `*` `_` ou `<` com a palavra selecionada envolve em vez de apagar (9 testes)
- a palavra continua selecionada: digitar `*` duas vezes vira `**negrito**`
- envolve várias seleções ao mesmo tempo
- sem seleção, digitar aspas funciona normalmente
- em código, `*` substitui a seleção (só Markdown envolve com `*`)
- formatação funciona com várias linhas selecionadas
- preview renderiza o Markdown ao vivo
- preview remove scripts e eventos perigosos
- links do preview abrem em nova aba
- modos Editor, Dividido e Preview mostram os painéis certos
- usar a barra no modo Preview volta para o modo Dividido
- documento que não é Markdown não mostra preview
- modo de visualização é lembrado depois de recarregar

### visual (94)

- mostra o Markdown formatado e esconde a barra do editor de texto
- entrar e sair do modo Visual sem editar não altera o texto
- digitar no modo Visual atualiza o Markdown
- Ctrl+B no modo Visual vira **negrito** no Markdown
- editar preserva o estilo do documento (listas com `*` e itálico com `*`)
- tabela editada mantém o separador `| --- |`
- Ctrl+S no modo Visual salva o texto mais recente
- trocar de aba mostra o conteúdo da outra e preserva o da primeira
- modo Visual é lembrado depois de recarregar
- menu "/" aparece em português
- **cada atalho documentado funciona no modo Visual**: negrito, itálico, tachado (os dois atalhos), código inline, títulos 1 a 6, título com `Ctrl+Shift`, listas numerada, com marcadores e de tarefas, e citação (16 testes)
- `Ctrl+K` pede o endereço e cria o link
- apertar o atalho duas vezes desfaz título, listas e citação (5 testes)
- digitar `"` `'` `(` `[` ou `{` com a palavra selecionada envolve em vez de apagar (5 testes)
- ao passar o mouse aparece o + na margem, sem a alça de arrastar
- clicar no + abre o menu de blocos
- arrastar pelo + não move o parágrafo
- começar a seleção pela margem esquerda não move o parágrafo
- se o editor visual não carregar, volta ao modo Dividido e avisa

Cursor pronto para digitar, sem clicar no texto, depois de:

- criar um arquivo novo pelo botão Novo, pelo + das abas e por Ctrl+Alt+N (3 testes)
- clicar no botão Visual
- trocar de aba
- fechar uma aba (digita na que ficou)
- mudar a linguagem para Markdown com o modo Visual escolhido
- recarregar a página
- voltar da tela de atalhos
- voltar do Visual para o modo Editor (comparação: o Monaco recebe o foco)

Listas no Markdown padrão (digitando com intervalo de 50 ms, como uma pessoa):

- lista com marcadores sai como `- item`; numerada, como `1. item`; de tarefas, como `- [ ] item`
- sublista criada com Tab fica colada ao item, sem linha em branco
- Enter num item vazio sai da lista e a linha vazia fica marcada com `<br />`, como no Typora
- listas que já estão no arquivo continuam iguais depois de editar outro trecho: compacta, espaçada, com sublista, numerada com sublista, começando em 3, com `1)`, de tarefas, com `*` e com parágrafo dentro do item (9 testes)

Fechamento automático:

- digitar `(`, `[` ou `{` insere o fechamento e o texto fica dentro (3 testes)
- digitar o fechamento em cima do automático não duplica (3 testes)
- Backspace entre um par vazio apaga os dois
- colado numa palavra, não fecha
- no Markdown, o texto entre parênteses sai normal (sem espaço especial antes)

Documento novo:

- pelo botão Novo, pelo + das abas e por Ctrl+Alt+N, mesmo vindo de uma aba JavaScript no modo Editor, abre em Markdown no modo Visual (3 testes)
- fechar a última aba abre um documento novo em Markdown, no modo Visual
- a aba que já existia continua com a linguagem dela

Também:

- a linha horizontal do modo Visual é sólida e tem pelo menos 2 px
- o texto não se mexe ao clicar para digitar, clicar abaixo do último item, selecionar com duplo clique, arrastando o mouse, com Shift e as setas ou com Ctrl+A, nem ao clicar em vários lugares e sair (7 testes)
- o cursor flutua por cima do texto (não ocupa espaço), tem 2 px e a cor do texto
- documento que não é Markdown não usa o modo Visual

Máquina de escrever:

- digitar e usar Enter no fim do documento mantém a linha no meio
- setas mantêm a linha no meio
- clicar não rola o texto; digitar em seguida centraliza
- dentro de um bloco de código a linha também fica no meio

### imagens (23)

- imagem sozinha sem título (link e embutida), com título, no meio da frase e sem descrição continua no texto depois de editar outro trecho no modo Visual (5 testes)
- a descrição da imagem é preservada (não vira "1.00")
- botão "Imagem" aparece só em documentos Markdown
- sem link e sem arquivo, o diálogo avisa e não insere nada
- cancelar fecha o diálogo sem inserir
- no modo Editor, insere `![descrição](link)` na posição do cursor
- no modo Visual, insere a imagem por link e ela aparece
- arquivo grande é reduzido para no máximo 1600 px e embutido no documento
- arquivo pequeno mantém o tamanho original
- no modo Visual, o arquivo enviado aparece como imagem
- arquivo que não é imagem mostra erro e não insere nada
- no modo Visual, "/" + Imagem abre o diálogo e insere a imagem no lugar do "/"
- imagem embutida aparece no preview

Colar e soltar (colar só no Edge: no Firefox, um colar simulado chega vazio):

- no modo Visual, colar um print embute a imagem reduzida no documento, sem endereço `blob:`
- no modo Visual, "Copiar imagem" de um site (imagem, html e link) também é embutida
- texto com imagem (do Word, por exemplo) cola como texto
- no modo Editor, colar um print insere `![](data:...)` na posição do cursor
- soltar um arquivo de imagem embute a imagem onde ela caiu, no Visual e no Editor (Edge e Firefox)
- fora do Markdown, colar uma imagem não insere nada

### mapa (13)

Modos Editor e Dividido (minimapa do Monaco):

- vem ligado no modo Editor, inclusive em arquivos que não são Markdown
- aparece no modo Dividido
- o botão Mapa desliga e liga o minimapa
- a escolha fica lembrada depois de recarregar
- clicar no minimapa rola o documento

Modo Visual (minimapa desenhado pelo editor):

- o mapa aparece ao lado da página e tem desenho
- desligar esconde o mapa e a página ocupa a largura toda
- a escolha também vale para o modo Visual depois de recarregar
- clicar no mapa rola o documento até aquele ponto
- arrastar a janela do mapa rola o documento
- rolar a página move a janela do mapa
- o mapa se atualiza ao digitar
- os botões do bloco de código ("js", "Copiar") não viram traços no mapa

### pastas (85)

Os 39 testes abaixo rodam duas vezes, uma com cada fonte de arquivos:

- **navegador** (`Pastas`): a pasta do computador no Edge, simulada (veja [Pasta simulada](#pasta-simulada)). Não roda no Firefox, que não abre pastas.
- **servidor** (`Pastas no homelab`): o servidor homelab ligado numa pasta temporária, no Edge e no Firefox. Os 8 testes que só existem no navegador (seletor de pasta, permissão, renomear e mover sem `move`, paleta e Edge sem acesso) ficam de fora.

Mais 7: o aviso no Firefox e os 6 da versão homelab, listados no fim.

Painel e pasta:

- o painel começa fechado; o botão Pastas abre e fecha, e a escolha fica lembrada (o foco vai para o botão Abrir pasta ao abrir, e para o texto ao fechar)
- abrir uma pasta mostra pastas primeiro, em ordem alfabética (Item 2 antes de Item 10), sem `.git` e `node_modules`, com o foco no primeiro item
- cada arquivo tem o ícone do seu tipo
- cancelar a escolha da pasta não muda nada
- clicar numa pasta expande e recolhe; o conteúdo é lido na hora; Recolher fecha todas
- pasta vazia mostra "Pasta vazia"
- Atualizar mostra o que mudou na pasta por fora do editor
- fechar a pasta volta ao início e mantém as abas
- a paleta de comandos abre uma pasta
- a largura do painel muda arrastando a borda (e com as setas), tem limite e fica lembrada

Arquivos:

- clicar num arquivo abre numa aba, com o foco no texto; clicar de novo só volta para ela; o arquivo da aba atual fica destacado
- arquivo que não é texto não abre
- Ctrl+S grava direto no arquivo da pasta

Criar:

- novo arquivo pelo topo do painel: nome sugerido com só o nome selecionado, abre no modo Visual com o foco pronto para escrever, e salva
- novo arquivo com outra extensão abre no modo da linguagem
- o nome sugerido não repete um que já existe
- botão direito numa pasta cria arquivo e pasta dentro dela
- botão direito num arquivo cria ao lado dele; no espaço vazio, na pasta aberta
- nome repetido (mesmo com maiúsculas diferentes), com caractere proibido, terminado em ponto ou reservado pelo Windows mostra o motivo e não cria nada; Esc desiste e devolve o foco

Renomear e excluir:

- renomear com F2 muda o arquivo e a aba aberta, inclusive a linguagem
- renomear sem mudar o nome, ou com Esc, não altera nada
- renomear funciona também quando o navegador não sabe mover (copia e apaga), para arquivos e pastas
- renomear uma pasta com um arquivo aberto: as pastas continuam expandidas e a aba continua salvando no lugar certo
- excluir pede confirmação; Cancelar mantém e Excluir apaga, fecha a aba e passa o foco ao item seguinte
- excluir um arquivo aberto com alterações avisa e mantém o texto na aba
- excluir uma pasta apaga tudo dentro e fecha as abas sem alterações

Mover:

- arrastar um arquivo para uma pasta move o arquivo, expande a pasta, e a aba aberta continua salvando nele
- soltar num arquivo leva para a pasta dele; no espaço vazio, para a pasta aberta
- arrastar uma pasta leva tudo junto, com as pastas expandidas e a aba aberta; parar sobre uma pasta fechada abre ela
- uma pasta não vai para dentro dela mesma, e soltar na própria pasta não muda nada
- Recortar e Colar pelo menu e por Ctrl+X e Ctrl+V; colar num arquivo cola na pasta dele; Esc desiste
- mover para uma pasta que já tem um item com o mesmo nome avisa e não muda nada
- mover funciona também quando o navegador não sabe mover (copia e apaga), para arquivos e pastas

Teclado e menu:

- dá para usar a árvore só com o teclado (setas, Home, End, Enter, Tab, Shift+F10)
- o menu do botão ⋯ anda com as setas, fecha com Esc e devolve o foco ao item

Sessão:

- depois de recarregar, a pasta, as pastas expandidas e o destaque da aba voltam, e a aba continua gravando no arquivo
- se o navegador pedir permissão de novo, um clique em "Permitir acesso" mostra a árvore
- permissão negada mostra o aviso e deixa tentar de novo

Navegadores sem o recurso:

- no Edge sem acesso a arquivos, o painel explica que não abre pastas
- no Firefox (motor do Zen), o botão Pastas aparece e explica que é preciso o Edge, o Chrome ou a versão homelab

Só na versão homelab (Edge e Firefox):

- a pasta do servidor já está no painel, o botão é Salvar e não há aviso de download; a pasta `.editor` não aparece
- documento novo é salvo na pasta do servidor com o nome perguntado, na pasta escolhida na árvore
- salvar com um nome que já existe avisa e não grava por cima
- arquivo alterado em outro aparelho: o editor pergunta antes de gravar por cima; Cancelar mantém o do servidor, Gravar por cima guarda o do outro aparelho nas cópias
- excluir manda para a lixeira do servidor
- com senha, o painel pede a senha uma vez (senha errada avisa; depois de recarregar, não pede de novo)

### textos (33)

- painel abre pelo botão do trilho, começa vazio e fecha pelo X; continua aberto depois de recarregar; a paleta de comandos mostra e esconde
- criar um texto mostra o cartão com nome, prévia (variáveis destacadas), abreviação e atalho
- o formulário recusa nome vazio, texto vazio, abreviação com espaço ou repetida
- botões de variável inserem {data}, {hora} e {cursor}; Cancelar e Esc fecham sem salvar
- editar muda o texto e mantém a posição; apagar pergunta antes (Cancelar mantém, Apagar remove)
- Copiar copia com {data} e {hora} preenchidas e sem {cursor}, e conta o uso
- Inserir põe o texto no cursor, troca o trecho selecionado, respeita o {cursor} (também com quebras de linha do Windows) e, vindo do formatador JSON, volta para o documento
- os cartões não mudam de lugar ao usar; os novos entram no topo
- busca por nome, texto e abreviação; Enter copia o primeiro; busca sem resultado avisa
- abreviação + Tab troca pelo texto; Tab sem abreviação conhecida continua inserindo a tabulação; Ctrl+Z desfaz a troca
- Alt+número no documento insere (Alt+1 e Alt+9); fora do documento copia; sem texto ligado não faz nada
- escolher um atalho já usado tira o atalho do outro texto
- textos, contagem e atalhos voltam depois de recarregar; exportar leva os textos; importar troca os atuais; importar sessão antiga mantém os atuais
- no modo Visual: Inserir no parágrafo do cursor, parágrafos e lista viram Markdown formatado, {cursor}, {data} e {hora}, abreviação + Tab e Alt+número

Os testes não leem a área de transferência de verdade (o Firefox do Playwright não deixa); o que é copiado fica guardado numa lista da página.

### homelab (11)

Testam a API do servidor direto, sem abrir o editor. Cada teste liga o servidor numa pasta temporária (`tests/homelab.js`). Rodam só no projeto `desktop`.

- serve o editor e diz que é a versão homelab; arquivos fora de `public/` não são servidos
- lista, lê e grava; gravar com a versão antiga dá conflito; "só se for novo" não grava por cima
- caminhos para fora da pasta (`..`, `\`, `C:`, caractere nulo) e a pasta `.editor` são recusados
- um atalho (link) que leva para fora da pasta é recusado para listar, ler, gravar e excluir
- alterações sem a origem da página do editor (ou de outro site) são recusadas
- só responde pelo IP, localhost, nomes da rede local ou os de `ENDERECOS` (contra DNS rebinding)
- arquivos maiores que 10 MB são recusados
- criar pasta e renomear não sobrescrevem nada; trocar só maiúsculas funciona
- excluir move para a lixeira; gravar por cima guarda as 10 últimas cópias
- ao ligar, a lixeira apaga o que tem mais de 30 dias
- com senha, nada de arquivos antes de entrar; senha errada é recusada; o cookie é `HttpOnly` e `SameSite=Strict`

### atalhos (26)

Em cada modo (Editor, Dividido, Preview e Visual), com o foco num botão, fora do texto:

- `Ctrl+S` salva o documento
- `Ctrl+Shift+S` salva como
- `Ctrl+O` abre um arquivo
- `Ctrl+Alt+N` cria uma aba nova
- `Ctrl+Alt+J` abre o formatador JSON

Em cada modo, com o foco no texto: `Ctrl+S` salva o documento.

Também:

- navegador sem gravação direta (Zen/Firefox): `Ctrl+S` no modo Visual com foco num botão salva no navegador
- atalho com um diálogo aberto não executa a ação

### json (13)

- entrada vazia mostra o estado vazio e desativa as ações
- formata automaticamente um JSON válido
- indentação com 4 espaços e com tabulação
- compactar remove espaços e quebras de linha
- JSON inválido mostra linha e coluna do erro
- "Ir para o erro" posiciona o cursor no erro
- corrigir o JSON esconde o erro
- "Usar aba atual" traz o conteúdo do documento
- documento JSON aberto preenche a entrada ao abrir o formatador
- copiar coloca o resultado na área de transferência
- "Abrir em nova aba" cria um documento JSON não salvo
- arrastar a alça muda a largura da entrada e ela continua depois de recarregar
- a alça respeita os limites (20% a 80%), anda com as setas e volta ao meio com duplo clique

### sessao (10)

- abas e conteúdo voltam depois de recarregar a página
- a ferramenta aberta também é restaurada
- painel de sessão abre, fecha com Esc e com clique fora
- painel mostra o horário do último salvamento e o número de abas
- exportar cópia baixa um JSON com todas as abas
- importar sessão substitui as abas
- importar com alterações pendentes pede confirmação
- importar arquivo inválido avisa e mantém as abas
- configurar backup em arquivo grava a sessão e mostra "Backup ativo"
- navegador sem backup em arquivo explica e esconde o botão

### celular (12)

Estes rodam numa tela de 390 × 844 (projeto `celular` no `playwright.config.js`).

- topo fica visível e a barra de ferramentas vai para baixo
- botões do topo mostram só ícones
- nada ultrapassa a largura da tela
- modo dividido empilha editor e preview
- minimapa fica desligado e o botão Mapa não aparece
- na versão online, o botão e o painel de pastas não aparecem
- na versão homelab, o botão Pastas aparece e o painel cobre a tela, sem passar da largura nem cobrir a barra de baixo, com linhas altas para o dedo
- na versão homelab, tocar num arquivo abre o texto e fecha o painel; o botão Pastas abre de novo
- na versão homelab, o botão ⋯ aparece sem passar o mouse e o menu renomeia
- na versão homelab, o menu do botão ⋯ recorta e cola em outra pasta; os itens não se arrastam com o dedo
- painel de sessão cabe na tela
- textos rápidos cobrem a tela sem passar da largura, com botões altos para o dedo, e fecham ao inserir

## Como os testes funcionam por dentro

### Servidor local

O Playwright sobe o `servidor.js`, que serve a pasta `public/` em `http://localhost:4173`, e para o servidor no fim. Se a porta já estiver em uso por um servidor anterior, ele é reaproveitado.

### Navegador limpo a cada teste

Cada teste roda num perfil de navegador novo. Por isso, o `localStorage` e o IndexedDB começam vazios, e um teste nunca depende do que outro deixou salvo. Os testes rodam em paralelo (6 ao mesmo tempo, por padrão).

### Arquivos simulados

Os testes não abrem as janelas de "Abrir" e "Salvar" do Windows, que travariam a execução. Em vez disso, `utilidades.js` substitui a File System Access API por uma versão simulada:

- `showOpenFilePicker` devolve os arquivos passados em `abrirArquivos`.
- `showSaveFilePicker` devolve um arquivo falso, e tudo o que é gravado fica em `window.__arquivosGravados[nome]`, onde o teste pode conferir.

Também dá para simular um navegador **sem** essa API (como o Firefox), para testar o caminho de download.

### Pasta simulada

Os testes de pastas (`pastas.spec.js`) também não abrem a janela de escolher pasta. O `showDirectoryPicker` simulado devolve a pasta `projeto` do armazenamento privado do navegador (o OPFS, *Origin Private File System*). Ele usa a mesma API das pastas do computador, então criar, ler, renomear e apagar acontecem de verdade, só que fora do disco. Cada teste começa com a pasta vazia e cria os arquivos de que precisa.

Três chaves do `localStorage` simulam situações do navegador: `teste-cancelar-pasta` faz o seletor ser cancelado, `teste-permissao-pasta` faz o navegador pedir permissão de novo depois de recarregar, e `teste-resposta-permissao` faz ele recusar o pedido.

### Funções de apoio (`utilidades.js`)

| Função | O que faz |
| --- | --- |
| `abrirEditor(page, opcoes)` | Abre o editor e espera o Monaco carregar. Devolve a lista de erros de JavaScript da página |
| `recarregar(page)` | Recarrega a página e espera carregar de novo |
| `definirConteudo(page, texto)` / `obterConteudo(page)` | Escreve ou lê o texto do documento atual |
| `focarEditor(page)` | Clica no editor para receber o teclado |
| `selecionar(page, linha, coluna, linhaFinal, colunaFinal)` | Seleciona um trecho (linhas e colunas começam em 1) |
| `novaAba(page, linguagem, conteudo)` | Cria uma aba, opcionalmente com linguagem e conteúdo |
| `nomesDasAbas(page)` | Lista os nomes das abas abertas |
| `editorJson(page, 'entrada' \| 'saida', texto?)` | Lê ou escreve nos editores do formatador JSON |
| `arquivosGravados(page)` | Devolve o que foi "gravado" nos arquivos simulados |

Opções de `abrirEditor`:

| Opção | Valores | Para quê |
| --- | --- | --- |
| `arquivos` | `'simulados'` (padrão), `'indisponivel'`, `'nativo'` | Simular a API de arquivos, removê-la ou usar a do navegador |
| `abrirArquivos` | `[{ nome, conteudo }]` | Arquivos que o "Abrir" simulado vai devolver, em ordem |
| `respostaPrompt` | texto | Resposta automática para `window.prompt` |

O aviso de "sair da página com alterações não salvas" é aceito automaticamente, para que `recarregar` funcione.

## Escrevendo um teste novo

Ao mudar ou criar uma funcionalidade, adicione o teste no arquivo da área correspondente. Exemplo de um teste novo em `tests/abas.spec.js`:

```js
test('duplo clique no + cria duas abas', async ({ page }) => {
    await abrirEditor(page);
    await page.locator('#nova-aba').click();
    await page.locator('#nova-aba').click();
    await expect(page.locator('.aba')).toHaveCount(3);
});
```

Boas práticas:

- **Um comportamento por teste**, com um nome que diga o resultado esperado ("fechar a última aba cria uma aba vazia").
- **Use os ids da página** (`#salvar`, `#json-erro`) como seletores. Se mudar um id no HTML, atualize os testes.
- **Prefira `await expect(...).toHaveText(...)`** em vez de `waitForTimeout`. O `expect` espera a tela atualizar sozinho, até 7 segundos.
- **Prepare o estado pela API do editor** (`definirConteudo`, `selecionar`) e **teste a ação pela interface** (clicar no botão, apertar o atalho). Assim o teste é rápido e continua testando o que a pessoa faz.
- **Confira que não há erros de JavaScript** quando fizer sentido:
  ```js
  const erros = await abrirEditor(page);
  // ...
  expect(erros).toEqual([]);
  ```

Para ver o teste rodando enquanto escreve:

```bash
npx playwright test -g "duplo clique" --headed
```

## Criando uma área nova

1. Crie `tests/<area>.spec.js`.
2. Em `tests/package.json`, adicione o script `"test:<area>": "playwright test <area>"`.
3. Em `tests/alterados.js`:
   - adicione a área em `areasConhecidas`;
   - adicione uma linha em `regras` com as palavras-chave das funções e dos ids dessa área.
4. Confira o mapeamento com uma alteração de teste:
   ```bash
   npm run test:alterado -- --listar
   ```
5. Atualize este documento.

## Quando um teste falha

O terminal mostra o que era esperado e o que apareceu. Por exemplo:

```
✘ markdown.spec.js › botão citacao aplica e remove o formato da linha
    Expected: "> item"
    Received: ">> item"
```

Para investigar:

- `npm run test:relatorio` abre o relatório no navegador, com o **print da tela** no momento da falha.
- Cada falha também gera um **trace** em `tests/resultados/`. Ele grava passo a passo o que o teste fez, com a tela, o console e a rede. Para abrir:
  ```bash
  npx playwright show-trace resultados/<pasta-do-teste>/trace.zip
  ```
- `npm run test:assistir` roda com o navegador aberto, para ver a falha acontecer.

As pastas `tests/relatorio/` e `tests/resultados/` são geradas a cada execução e ficam fora do git.

### Testes instáveis (flaky)

Um teste que falha é **repetido uma vez** automaticamente (`retries: 1` no `playwright.config.js`). Se passar na segunda tentativa, o resultado mostra, por exemplo, `1 flaky`, e o push segue. Isso acontece por motivos que não são defeitos do editor:

- com vários testes em paralelo, o computador fica ocupado e o navegador perde o tempo de um duplo clique ou de uma digitação.

Um defeito de verdade falha nas duas tentativas e continua bloqueando o push. Se o mesmo teste aparecer como instável com frequência, vale investigar: rode `npx playwright test <área> --repeat-each=5` para tentar reproduzir.

## Solução de problemas

| Problema | Causa provável | Solução |
| --- | --- | --- |
| Todos os testes falham esperando `window.editor` | `public/vendor/` incompleto | Confira se `public/vendor/` veio inteiro do git; para refazer, `cd ferramentas && npm ci && npm run gerar` |
| `browserType.launch: Chromium distribution 'msedge' is not found` | Edge não instalado | Instale o Edge ou rode com `NAVEGADOR=chrome` |
| `As dependências dos testes não estão instaladas` | Falta `npm install` | `cd tests && npm install` |
| O site não atualizou depois do push | Algum teste falhou no GitHub, ou a publicação ainda está na fila | Veja a aba **Actions** do repositório |
| A publicação falha com erro de autenticação | Segredo do Cloudflare ausente ou vencido | Crie um token novo e atualize `CLOUDFLARE_API_TOKEN` no GitHub |
| O push não roda os testes no computador | O hook opcional está desligado (o padrão) | `git config core.hooksPath .githooks` |
| Erro `\r: command not found` no push | O hook ficou com quebras de linha do Windows | O `.gitattributes` evita isso; se acontecer, rode `git checkout -- .githooks/pre-push` |
| Porta 4173 em uso | Outro programa usando a porta | Feche o programa ou mude `porta` no `playwright.config.js` |
| Teste de copiar falha raramente | A área de transferência é do sistema inteiro | Rode de novo; evite copiar algo enquanto os testes rodam |

## Limitações

- **O navegador não grava arquivos reais nos testes.** A gravação pelo navegador usa a API simulada (ou o armazenamento privado do navegador, nos testes de pastas). Só o servidor homelab grava de verdade, numa pasta temporária. O comportamento das janelas nativas do Windows e das permissões do navegador precisa ser conferido à mão.
- **O container Docker não é testado.** Os testes ligam o `servidor/servidor.js` direto pelo Node, que é o mesmo comando que o container roda.
- **A aparência não é comparada pixel a pixel.** Os testes conferem estrutura, textos, posições e tamanhos, mas não pegam, por exemplo, uma cor errada.
- **Edge e Firefox.** O Safari não é testado automaticamente. No Firefox, o teste de copiar para a área de transferência é pulado, porque o Firefox não deixa testes lerem a área de transferência.
- **A escolha da área é por palavras-chave.** Funciona bem para o código atual. Se uma função nova tiver um nome que não diz a área, adicione-a em `funcoesConhecidas` no `alterados.js`.
