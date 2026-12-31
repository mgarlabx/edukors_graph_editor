# Guia do professor — Edukors Graph Editor

Este guia mostra como criar um curso no Edukors Graph Editor, do primeiro passo até o arquivo pronto para publicar. Você não precisa escrever JSON: tudo se faz no mapa e no inspetor.

## 1. A ideia em uma frase

Um curso é um **grafo**. Cada **nó** é um passo que o estudante vê ou faz (um texto, um quiz, um formulário) ou uma avaliação que a IA faz por trás. Cada **seta** (edge) diz qual passo vem depois, e pode ter uma **condição**: "se acertou 70% ou mais, vá para cá; senão, para lá".

## 2. Instalar e abrir

**No Mac** (Apple Silicon ou Intel, macOS 11 ou mais recente):

1. Baixe o [`Edukors-Graph-Editor-mac.dmg`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-mac.dmg), abra-o e arraste o app para a pasta **Aplicativos**.
2. Abra o app. Na primeira vez, o macOS pergunta se deseja abrir um app baixado da Internet: clique em **Abrir**.

**No Windows** (10 ou 11, 64 bits):

1. Abra a página do editor na Microsoft Store, [Edukors Graph Editor](https://apps.microsoft.com/detail/9N0N0P3GVRCK), e clique em **Obter** (se o app da Microsoft Store abrir, clique em **Obter** nele também). Sem aviso e sem senha de administrador.
2. O editor fica no menu Iniciar. As versões novas chegam pela Microsoft Store, como as de qualquer app instalado por ela.

Sem a Microsoft Store (alguns computadores de escola a têm desligada), use o instalador:

1. Baixe o [`Edukors-Graph-Editor-windows.exe`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-windows.exe). Se o navegador disser que o arquivo não é baixado com frequência, abra o menu **…** ao lado dele e escolha **Manter** (no Edge, também **Mostrar mais → Manter assim mesmo**).
2. Abra o arquivo baixado. Esse instalador não tem assinatura digital, por isso o Windows mostra **O Windows protegeu o computador**. Clique em **Mais informações** e depois em **Executar assim mesmo**.
3. O instalador não pede senha de administrador; em seguida o editor abre e fica no menu Iniciar.

Se o Windows disser que **bloqueou** o instalador, sem o botão *Executar assim mesmo*, o computador tem o **Controle Inteligente de Aplicativos** ligado ou uma regra da escola que só aceita programas assinados. Instale pela Microsoft Store ou fale com quem cuida do computador.

**No Linux** (64 bits, x64):

- No **Ubuntu, Debian, Mint** e derivados, baixe o [`Edukors-Graph-Editor-linux.deb`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.deb) e abra-o com dois cliques (ou rode `sudo apt install ./Edukors-Graph-Editor-linux.deb` na pasta em que ele está). A instalação pede a sua senha; depois, o editor fica no menu de aplicativos.
- Em **outras distribuições**, baixe o [`Edukors-Graph-Editor-linux.AppImage`](https://github.com/mgarlabx/edukors_graph_editor/releases/latest/download/Edukors-Graph-Editor-linux.AppImage), marque-o como executável (botão direito → **Propriedades → Permissões → Permitir executar como programa**, ou `chmod +x` no terminal) e abra-o. Ele roda sem instalar, de onde estiver.

**Versões novas.** Quando sai uma versão nova, o editor mostra um aviso, "A versão … está disponível.", com o botão **Baixar**: ele abre a página de download, e você instala a versão nova como instalou a primeira. O editor não se atualiza sozinho. Na Microsoft Store, quem atualiza é a própria Store.

**Em todos os sistemas**, na primeira vez, o editor mostra os **Termos de uso** (a licença MIT, explicada): é preciso clicar em **Aceitar** para continuar (**Recusar e sair** fecha o editor). Eles ficam depois em **Ajuda → Termos de uso**. A versão do editor aparece na barra de baixo da janela e no alto da **Ajuda**. A partir daí você pode criar um **Novo** curso ou **Abrir** um arquivo. Para ver como um curso é montado, baixe os [cursos de exemplo](https://github.com/mgarlabx/edukors_graph/blob/main/samples/samples.README.md) (*Cats of the World*, oito arquivos `.egf`, cada um explicado) e abra-os no editor; eles também rodam, cada um com um vídeo curto, em [edukors.org/graph](https://edukors.org/graph/).

### Os arquivos do curso: `.egrx` e `.egf`

- O editor salva o curso num arquivo **`.egrx`**: um pacote com o curso, a arrumação do mapa e as conversas com o assistente de IA sobre ele. É o arquivo de trabalho.
- Um curso **`.egf`** (ou um `.json` antigo) também abre no editor, com **Abrir**, **Recentes** ou dois cliques. Ele abre como um curso **ainda não salvo**: ao salvar, o editor pede um nome e uma pasta para o `.egrx`. O arquivo `.egf` original nunca é alterado por **Salvar**.
- O `.egf` continua sendo o arquivo que se publica (seção 12): para gerá-lo, use **Exportar**.
- Depois de instalado, um `.egrx` ou um `.egf` abre no editor com dois cliques.

### Vindo da versão 2.20

Na primeira vez que esta versão abre, ela traz da 2.20, uma vez só, o que já estava lá: as configurações do editor, as configurações e as skills do assistente de IA, os termos já aceitos, os **Recentes** que ainda existem, o idioma e o tema. A chave da OpenRouter não vem junto: cole-a de novo em **Configurações → IA no preview** (seção 9). Os dados da 2.20 ficam onde estavam.

Ao abrir um `.egf`, as conversas que a 2.20 guardou sobre aquele arquivo entram no histórico do assistente daquele curso.

A versão 2.20 não abre arquivos `.egrx`. Para levar um curso de volta para ela, use **Exportar → Curso (.egf)**.

## 3. A tela

| Parte                                   | O que faz                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Barra de cima**                 | Da esquerda para a direita: o logotipo (abre edukors.org); **Arquivo** (Novo, Abrir, Recentes, Salvar, Exportar, Mostrar na pasta); as vistas **Mapa / EGF / Preview / Preview com mapa**; Desfazer e Refazer; Recortar, Copiar, Colar, Duplicar e Excluir; **Inserir nó**, **Enquadrar o grafo** e **Problemas**; **Configurações** e **Ajuda**. Na ponta direita, o botão do **Assistente de IA**. |
| **Abas de curso** (logo abaixo)   | Um curso aberto por aba; o ＋ cria um curso novo.                                                                                                                                                                                                                                              |
| **Segunda barra** (acima da área de trabalho) | A mesma em todas as vistas, só com ícones; pare o mouse sobre um deles para ler o nome. As setas **»** e **«**, na ponta esquerda, abrem e fecham o inspetor. **Info** mostra nele as informações do curso, e **Resources**, os recursos comuns. No Preview, **Node** mostra o passo na tela. O ícone do que está no inspetor fica com o fundo pintado. À direita ficam os comandos da vista. |
| **Mapa** (centro)                 | Os passos e as setas. Arraste os passos para organizá-los, ou arraste o título de uma seção para mover a seção inteira; ⇧⌘L organiza tudo automaticamente.                                                                                                                              |
| **Inspetor** (barra lateral, à esquerda) | O conteúdo do que estiver selecionado. O título, o tipo e o id ficam fixos no alto; abaixo, três abas: **Dados** (a identificação), **Especificações** (o que é próprio do tipo: o conteúdo, as perguntas, o julgamento…) e **Extras**. Começa fechado; abre ao clicar num passo ou numa seta do mapa, e as setas **»** e **«** da segunda barra abrem e fecham. A borda dele se arrasta para mudar a largura. Sem nada selecionado, mostra as informações do curso. |
| **Assistente de IA** (à direita)  | O painel do assistente (seção 12). Abre e fecha pelo seu botão, independente do inspetor: os dois podem ficar abertos juntos.                                                                                                                                                                    |

Sem nenhum curso aberto, a barra mostra só Novo, Abrir, Recentes, Configurações e Ajuda.

### Configurações e Ajuda

**Configurações** (⚙, ou ⌘,) tem quatro partes:

- **Interface**: o **Idioma da interface** (os textos do editor; o idioma do curso não muda), o **Tema** (Sistema, Claro ou Escuro) e o **Tamanho da fonte**, de 80% a 200% (também com ⇧⌘+ e ⇧⌘−). Em chinês e em hindi, os textos próprios do editor e este guia aparecem em inglês.
- **Assistente de IA**: as contas e as opções do assistente (seção 12).
- **IA no preview**: a chave da OpenRouter e os modelos do Preview (seção 9).
- **Este curso**, com um curso aberto: a **Memória** do assistente (seção 11), as **Instruções para a IA** deste curso, que o assistente lê junto com as suas preferências, e o **Contexto de teste** (seção 9). Ficam no arquivo `.egrx` e nunca vão para o `.egf` exportado.

A **Ajuda** tem três abas: **Guia rápido**, **Guia completo** (este guia) e **Termos de uso**.

### Vários cursos ao mesmo tempo

Cada curso que você abre ou cria ganha uma **aba de curso**, logo abaixo da barra de cima. Clique numa aba para trocar de curso: cada um guarda o seu desfazer, a seleção, a posição do mapa e o Preview. A aba indica quando há alterações não salvas; o ✕ fecha a aba e, se houver algo a salvar, o editor pergunta antes. Abrir um arquivo que já está aberto só mostra a aba dele.

Se o editor fechar de repente com alterações não salvas, na próxima abertura ele oferece **Recuperar** ou **Descartar** esses cursos. Um curso recuperado abre como "… (recuperado)", ainda sem salvar; o arquivo original não é tocado.

Para **levar passos de um curso para outro**: selecione os passos no mapa, tecle ⌘C, troque de aba, clique no mapa e tecle ⌘V. Os passos chegam com ids novos, perto do centro da tela e na mesma arrumação; as setas entre eles vêm junto. As referências de um para o outro passam a apontar para as cópias: uma *Nota (IA)* copiada com o seu formulário avalia o formulário copiado. Os textos chegam nos idiomas do curso de destino; se faltar o idioma principal dele, o texto original vai para esse idioma, para você traduzir ali mesmo.

Também dá para colar no mapa um passo copiado da aba **EGF** (o objeto inteiro do passo, de `{` a `}`).

### A vista EGF

A vista **EGF** mostra o arquivo do curso como texto. As setinhas ao lado dos números das linhas fecham e abrem cada parte; uma linha separa as seções do arquivo, e uma linha pontilhada separa os passos. Na segunda barra:

- **Buscar no arquivo**, com os botões de anterior e próximo na própria caixa de busca.
- **Abrir tudo** e **Fechar tudo**. Fechar tudo deixa à vista só as seções.
- **Sugerir o que escrever aqui** mostra o que cabe na posição do cursor.
- **Formatar** arruma os espaços e as quebras de linha.

Clique no texto de um passo para abrir o inspetor nele.

## 4. Os tipos de passo

**O que o estudante vê**

| Tipo         | Para quê                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Texto        | Uma lição escrita em markdown (títulos, listas, negrito, imagens, fórmulas).                                   |
| HTML         | Uma página interativa pronta (simulações, gráficos).                                                           |
| HTML avançado | Uma página com uma só estrutura para todos os idiomas, mensagens traduzidas à parte e recursos comuns do curso (seção 5). |
| Texto com IA | A IA escreve o texto na hora, para aquele estudante (por exemplo, um reforço sobre o que ele errou).              |
| HTML com IA  | A IA monta uma página para aquele estudante.                                                                      |
| Quiz         | Perguntas objetivas, cada uma com uma opção correta.                                                             |
| Formulário  | Campos para o estudante preencher; com instruções e um campo de texto longo vira uma **tarefa de escrita**. |
| Sim/não     | Uma pergunta de sim ou não, que costuma abrir um caminho mais longo ou mais curto.                                |

**O que a IA decide, sem o estudante parar** (aparecem como losangos)

| Tipo               | Para quê                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Escolha (IA)       | A IA escolhe uma opção de uma lista que você escreveu (por exemplo: "reforço", "normal", "avançado").          |
| Nota (IA)          | A IA situa o trabalho do estudante numa escala de níveis que você escreveu; com pontos, vira uma nota de 0 a 100. |
| Probabilidade (IA) | A IA responde a uma pergunta de sim ou não com a probabilidade do sim.                                             |

**O que o curso pede à plataforma** (grupo **Execução** em **Inserir nó**)

| Tipo | Para quê |
| ---- | -------- |
| Ação | Pede à plataforma que execute um serviço, como publicar o texto do estudante no fórum da turma. A resposta do serviço fica guardada e decide o caminho. |

## 5. Criar um curso, passo a passo

1. **Novo curso.** Clique em **Novo** na barra de cima (ou no ＋ ao lado das abas de curso). Com nada selecionado, preencha no inspetor o título, o autor e, se quiser, a descrição e um aviso (disclaimer), que o estudante lê antes de começar. O autor já vem como "a ser informado": troque pelo nome certo.
2. **Adicione passos.** Clique em **Inserir nó** na barra de cima e escolha *Texto*: o passo novo aparece abaixo do que estiver selecionado e já vem selecionado. Escreva o título no inspetor. O conteúdo aparece ali só para leitura: clique no ✎ (ou no próprio texto) para abri-lo no editor de conteúdo.
3. **Ligue os passos.** Puxe do círculo embaixo de um passo até outro. Isso cria uma seta.
4. **Marque o início.** O primeiro passo do curso tem o selo ▶. Para mudar, marque "Este é o nó de início do curso" no passo desejado.
5. **Salve** com ⌘S (ou **Salvar**). Na primeira vez, o editor pede o nome e a pasta; ele grava um arquivo só, `meu-curso.egrx`, com o curso, a arrumação do mapa e as conversas com o assistente. **Salvar como** (⇧⌘S) grava uma cópia com outro nome. Mover um passo no mapa também é uma alteração: a aba do curso indica que há algo a salvar até você salvar.

### O editor de conteúdo

O conteúdo de um passo *Texto* (markdown) ou *HTML*, e o prompt de um passo *Texto com IA* ou *HTML com IA*, não se editam no inspetor: lá aparecem só para leitura, e o ✎ ao lado do nome do campo (ou um clique no texto) abre o editor, que ocupa a área de trabalho, entre o inspetor e o assistente de IA.

- **Raw** mostra o texto como ele é escrito; **View**, como o estudante o vê.
- A barra tem os comandos principais: título, negrito, itálico, lista com marcadores, lista numerada, link e imagem (no HTML, também parágrafo). Eles agem sobre o trecho selecionado; ⌘B, ⌘I e ⌘K aplicam negrito, itálico e link.
- O prompt se escreve em markdown, com a mesma barra. Nele, e no conteúdo de qualquer passo, a lista **Inserir {{STORAGE: …}}** põe um valor salvo no texto; digitar `{{` abre a lista de chaves ali mesmo, no ponto do cursor (seção 6).
- Em **View**, cada `{{STORAGE: …}}` aparece como uma etiqueta com o nome da chave (verde para as chaves do contexto), no lugar onde o estudante verá o valor.
- O ícone na ponta direita da barra liga e desliga a quebra das linhas longas.
- Num curso com vários idiomas, o seletor no alto troca o idioma do texto.
- O botão **Assistente de IA**, na ponta direita da barra de cima, abre e fecha o assistente ao lado do texto. Ele sabe qual texto você tem aberto e em qual idioma: peça "deixe este texto mais curto", "acrescente um exemplo aqui", "traduza isto para o espanhol", e o que ele escrever aparece na caixa (⌘Z desfaz).
- O que você digita vai para o curso na hora: **Concluir** (ou Esc) fecha o editor sem perder nada, e ⌘Z desfaz.

### Link que abre numa janela sobre o curso (Peek Frame)

Um link comum abre em outra aba. Com a marca `peekframe`, a página abre numa janela sobre o curso, e o estudante volta ao passo ao fechá-la (no ✕ ou com Esc).

No editor de conteúdo, selecione o texto do link, clique no ícone de janela ao lado do ícone de link, escolha o tamanho e escreva o endereço no lugar de `url`. O editor escreve a marca por você:

- Em markdown: `[Wikipédia](https://www.wikipedia.org){.peekframe size=1}`
- Em HTML: `<a class="peekframe" data-size="1" href="https://www.wikipedia.org">Wikipédia</a>` (também funciona dentro de um texto em markdown)

| Tamanho | Janela |
| --- | --- |
| `1` | Pequena (50% da largura e da altura) |
| `2` | Média (70%), a que vale quando o tamanho não é informado |
| `3` | Grande (90% da largura, 85% da altura) |

Em telas estreitas, como a de um celular, a janela ocupa quase toda a largura nos três tamanhos. O endereço precisa começar com `https://`. Alguns sites não permitem ser abertos dentro de outra página e aparecem bloqueados: teste o link no preview e, se isso acontecer, use um link comum.

### HTML avançado: uma estrutura para todos os idiomas

Num curso em vários idiomas, um passo *HTML* elaborado precisaria de uma cópia inteira por idioma. No passo *HTML avançado*, a estrutura é escrita uma vez, e só as **mensagens** são traduzidas. Só este tipo de passo usa os recursos comuns do curso.

- No inspetor, os grupos têm os nomes do arquivo do curso (`html` ou `template`, `styles`, `scripts`, `messages`) e começam fechados.
- Escolha **html** para escrever a página no próprio passo, ou **template** para usar um modelo do curso: é um ou outro. Ao trocar, o que estava no outro lado fica guardado enquanto o curso estiver aberto, e volta se você voltar.
- `{{MSG: nome}}` mostra a mensagem com esse nome, no idioma do estudante. Crie as mensagens em `messages`, no próprio passo, e traduza trocando o idioma dos textos no alto do inspetor. Elas aparecem na ordem em que o texto as usa. Sem tradução, aparece o texto do idioma de origem.
- O que vários passos usam fica no curso: clique em **Resources**, na segunda barra. Ali estão `messages` (mensagens comuns), `templates` (trechos de HTML, `{{TEMPLATE: nome}}`), `styles`, `scripts` e `assets` (mídia embutida, `<img src="{{ASSET: nome}}">`).
- Para destacar parte de uma mensagem, use `{{RICH: nome}}` e marque o trecho: `Conte até [[destaque]]três[[/destaque]].` O modelo `destaque` diz como ele aparece: `<strong>{{SLOT}}</strong>`.
- Ao lado do nome de cada mensagem, modelo, estilo, script ou mídia, o lápis renomeia e a lixeira remove. Renomear em **Resources** muda também todas as referências do curso. No passo, muda as do próprio `html`; se um modelo do curso usa a mensagem, o nome não pode mudar ali. Ao remover algo em uso, o editor mostra onde e pede confirmação.
- No editor de conteúdo, **View** mostra o resultado no idioma escolhido; o texto é um só. Um nome errado aparece no painel **Problemas**, com o passo e o campo.

A mídia embutida aumenta o arquivo do curso: prefira imagens pequenas. Antes de publicar, confira se a plataforma já aceita passos *HTML avançado*; o Preview e o **Player (HTML)** exportado aceitam.

## 6. Caminhos diferentes para estudantes diferentes

Quando um passo tem mais de uma seta saindo, o estudante segue **a primeira cuja condição vale**. As setas são numeradas nessa ordem.

1. Clique numa seta e abra a aba **Especificações** para ver o **editor de condições**.
2. Escolha a **chave** (o que o estudante produziu, como `q1.percent`, a porcentagem de acertos do quiz `q1`), o **operador** (≥, <, =…) e o **valor**. O editor mostra a escala de cada chave (0–100, 0–1, sim/não…). A chave é um texto: corrija ali mesmo ou clique nela para escolher outra da lista.
3. Para mais uma condição, clique em **Adicionar condição**. Junte-as com **E** (todas valem) ou **OU** (ao menos uma vale).
4. Toda vez que há condições, deixe **uma seta sem condição por último**: é o "caso contrário". Uma seta nova criada depois dela já entra antes, com uma condição para você ajustar.
5. Para mudar a ordem, use ↑ ↓ na lista "Edges que saem deste nó".

**Cuidados que o editor lembra:**

- Depois de um passo da IA (losango), sempre deve haver uma seta sem condição: se a IA não conseguir julgar, o estudante sai por ela.
- A nota de um passo *Nota (IA)* vai de 0 até o número de níveis menos um (por exemplo, de 0 a 2) e não é inteira. Para comparar com uma nota de 0 a 100, dê **pontos** aos níveis e use `s1.percent`.
- Evite "igual a" em números produzidos pela IA; use ≥ ou <.

### Mostrar um valor salvo

`{{STORAGE: chave}}` mostra ao estudante algo que ele já fez: "Você escolheu **{{STORAGE: f1.felino}}**", "Você acertou {{STORAGE: q1.percent}}% do quiz". Funciona em todo texto que o estudante lê (o conteúdo de um passo *Texto* ou *HTML*, a pergunta, o comentário e as opções de um quiz, as instruções e os rótulos de um formulário, a pergunta de um *Sim/não*), no prompt de um passo com IA e no state de uma avaliação. Em todos esses campos, digitar `{{` abre a lista de chaves.

- A chave precisa vir de um passo **anterior**. As respostas de um passo só são gravadas quando o estudante segue adiante; por isso o editor avisa quando um texto mostra uma chave do próprio passo (o comentário de um quiz, por exemplo, apareceria vazio).
- Títulos, a descrição e o aviso do curso, os títulos de seção e os rótulos *Sim* e *Não* aparecem como estão escritos: ali a etiqueta não é trocada, e o editor avisa.
- Dentro de código (`` `assim` `` ou num bloco ```), a etiqueta também aparece como está. Use isso quando quiser mostrar a própria etiqueta, num curso sobre o editor, por exemplo.

### Campo que já vem preenchido

Um campo de formulário pode começar preenchido, no **Valor inicial** do inspetor: um texto fixo ou um valor salvo, como `{{STORAGE: ctx.name}}` ou `{{STORAGE: f1.objetivo}}` (digite `{{` para escolher). O estudante confirma ou corrige; o que fica salvo é o que estiver no campo quando ele seguir adiante, e *Obrigatório* e os limites de palavras valem para isso.

- Num campo com opções, o valor inicial é o *valor* de uma opção; numa caixa de seleção múltipla, vários valores separados por vírgula. Se o valor salvo não for nenhuma das opções, o campo começa vazio.
- A chave precisa vir de um passo **anterior**, nunca do próprio formulário: quem volta ao formulário vê a resposta que já deu, e não o valor inicial.

### O contexto: o que o player já sabe do estudante

A plataforma que abre o curso pode entregar a ele um **contexto**: o nome do estudante, a cidade, o nível a que ele chegou num curso anterior. Cada informação vira uma chave que começa com `ctx.`, como `ctx.name` ou `ctx.prev.level`, e quem escolhe esses nomes é a plataforma. Nenhum passo do curso produz essas chaves, mas elas podem ser usadas:

- **numa seta**, para mudar o caminho: `ctx.prev.level ≥ 2` leva quem já fez o curso anterior para uma parte mais avançada;
- **num texto**, com `{{STORAGE: ctx.name}}`.

Nem toda plataforma entrega um contexto, e uma sessão anônima não tem nenhum. Sem a chave, o texto fica vazio e a condição não vale. Por isso o passo cuja seta testa uma chave `ctx.` precisa de **uma seta sem condição** (o editor acusa erro sem ela), e o texto deve fazer sentido mesmo sem o valor. Para experimentar, use o **Contexto de teste** (seção 9).

### Uma ação: pedir à plataforma que faça algo

Uma **Ação** pede à plataforma que execute um serviço quando o estudante chega a ela, sem que ele precise clicar em nada. No inspetor, na aba de especificações:

- **Serviço** é o nome pelo qual a plataforma conhece o serviço, como `discussion.post`. A plataforma decide como ele roda, para onde vai e quem pode usá-lo; o arquivo do curso não guarda endereços nem senhas.
- **Parâmetros** são pares de nome e valor. O valor é um texto fixo (`reflexao-aula-01`) ou usa valores salvos, como `{{STORAGE: f1.texto}}` ou `{{STORAGE: ctx.discussion.target}}` (digite `{{` para escolher). O texto do estudante vai como ele escreveu. Os nomes precisam ser diferentes entre si; enquanto houver um nome vazio ou repetido, o inspetor avisa e não grava.

A resposta do serviço fica guardada com o id da ação: uma resposta `{"success": true, "id": 12345}` vira `a1.success` e `a1.id`, e um campo dentro de outro vira `a1.moderation.status`. Quem define esses campos é o serviço. As setas que saem da ação leem essas chaves; teste o caso mais específico primeiro (por exemplo, a moderação antes do sucesso). Toda ação precisa de **uma seta sem condição, por último**, porque o serviço pode não responder nada; sem ela o editor acusa erro.

Para publicar algo em nome do estudante, ponha antes da ação um **Sim/não** que mostre o texto exato, onde ele vai aparecer e quem vai lê-lo, sem resposta marcada, e só o "sim" leva à ação. Se faltar um valor que um parâmetro usa, a plataforma não chama o serviço e o estudante segue pela seta sem condição.

## 7. Uma tarefa de escrita avaliada pela IA

O padrão é **Formulário → Nota (IA) → Texto com IA**:

1. **Formulário** com *instruções* (o enunciado: o que escrever, quantas palavras, o que será avaliado) e um campo *Texto longo*, com mínimo e máximo de palavras.
2. **Nota (IA)**. No **state**, escreva a tarefa e insira o texto do estudante com `{{STORAGE: f1.texto}}` (digite `{{` e escolha a chave na lista). Em cada **pergunta**, diga o que avaliar e o que ignorar ("Avalie as evidências. Não avalie ortografia."), e descreva os níveis do mais fraco ao mais forte.
3. **Texto com IA** com **From** apontando para a Nota. O prompt diz só *como* escrever o comentário (tom, tamanho, o que elogiar); a nota já está decidida.
4. Setas: Nota → comentário com a condição `s1.percent ≥ 0` (quer dizer "houve julgamento"), e Nota → próximo passo sem condição.

Em todo passo, a aba **Dados** começa aberta e as partes das outras abas, fechadas; clique no nome para abrir. Na Nota, na Escolha e na Probabilidade, cada pergunta tem `key` (o nome da resposta), `instructions` (o que a IA responde) e `criteria` (as opções, os níveis ou o que conta como sim e como não). Ao mudar uma `key` ou o nome de uma opção, as setas e os textos que a usam acompanham.

A avaliação vale com qualquer confiança. Para exigir um mínimo, use a confiança na condição da seta, por exemplo `s1.clareza-confidence ≥ 0.7`; quem ficar abaixo sai pela seta sem condição.

## 8. Encontrar e corrigir problemas

O botão **Problemas** na barra de cima (ou ⇧⌘M) abre e fecha o painel de problemas, embaixo do mapa, com os erros e os avisos do curso; clique num item para ir até o passo ou a seta. Os passos com problema também ganham um selo vermelho ou laranja no mapa.

- **Erros** impedem o curso de funcionar (uma seta para um passo que não existe, um quiz sem resposta correta).
- **Avisos** são conselhos (um texto muito curto, uma tradução que falta, um recurso comum que nenhum passo usa). O curso funciona, mas vale a pena ler.
- **Notas ℹ** aparecem só em **Todos**, com a etiqueta *contexto de teste*: o curso lê uma chave `ctx.` que o seu contexto de teste não tem. Não é problema do curso; é só para você saber que o preview vai tratar o estudante como alguém sem essa informação.
- Notas com a etiqueta *resposta de teste* fazem o mesmo para as ações: o curso lê uma chave, como `a1.moderation.status`, que a resposta de teste daquela ação não tem.

O editor aplica as mesmas regras que o player usa para conferir um curso antes de importá-lo.

## 9. Testar como o estudante (Preview)

Na vista **Preview** você faz o curso como o estudante, com a IA de verdade.

1. Em **Configurações → IA no preview**, cole a sua **Chave da OpenRouter** e clique em **Guardar chave**. Ela fica guardada cifrada pelo próprio sistema e nunca é mostrada à página do editor; **Apagar** a remove. Na mesma seção ficam os modelos de **Geração** e de **Julgamento**, com os mesmos valores do player.
2. Os textos com IA são gerados na hora; as notas e escolhas da IA são feitas como no servidor, com o mesmo modelo e os mesmos limites.
3. Na segunda barra, **Node** abre no inspetor o passo na tela, sem sair do preview; o id do passo aparece ao lado. Com o inspetor aberto, ele acompanha o estudante de passo em passo, também quando este revê um passo anterior. **Info** e **Resources** mostram o curso no lugar do passo, até você clicar em **Node**. Na tela inicial, antes de começar, o inspetor mostra as informações do curso. Para recomeçar, use o botão do próprio player: o curso recomeça como está na tela, mesmo sem salvar, sem as respostas do teste e com o que você tiver mudado à mão em **Armazenamento**.
4. O botão na ponta direita da barra do preview abre e fecha o painel **Chamadas, estado, caminho e console** (ele começa fechado):
   - **Chamadas**: cada chamada à IA, com modelo, tokens, custo e tempo. Clique para ver o que foi enviado e a resposta.
   - **Estado**: tudo o que o estudante já produziu. A janela **Armazenamento** (na barra de cima) mostra só as chaves guardadas e os valores, também as `ctx.`. Você pode editar, baixar em JSON e subir um arquivo: confira o texto e clique em **Aplicar** para o preview continuar no mesmo passo.
   - **Caminho**: cada passo, a seta tomada e a condição que a decidiu; o caminho também aparece em verde no mapa. Use **Voltar ao nó** para testar outro ramo sem refazer tudo.
   - **Console**: o que o curso escreve no console do navegador e os erros que ele não trata, também os de uma página HTML, cada linha com a hora e o passo de onde veio. Use para entender por que uma simulação não funciona.
5. Se você editar o curso com o preview aberto, clique em **Aplicar alterações**, na segunda barra, para recarregar mantendo o estudante onde está. Salvar o arquivo faz o mesmo.
6. Os links de um passo abrem no navegador do seu computador, e o preview continua onde estava. Um link com `peekframe` abre na janela sobre o curso; ali, um site que depende de cookies ou de login pode não funcionar como no player.
7. A vista **Preview com mapa** (⇧⌘P) é o mesmo preview com o mapa do curso ao lado, como o estudante o vê na plataforma: o mapa marca os passos já feitos e o caminho percorrido, e acompanha o passo atual. As setas na divisa entre as duas metades ampliam uma delas. Clicar num passo desse mapa abre a vista **Mapa** com ele selecionado e o inspetor aberto; também dá para arrastar e aproximar. Trocar entre as duas vistas não reinicia o estudante.

**O contexto de teste.** Em **Configurações → Este curso → Contexto de teste**, escreva o que uma plataforma saberia sobre o estudante, como um objeto JSON: `{"name": "Ana", "prev": {"level": 2}}`. O preview entrega isso ao curso como o player faria, e as chaves aparecem como `ctx.name` e `ctx.prev.level` (as letras viram minúsculas; `_` e espaços viram `-`). O que não puder virar chave (um valor vazio, uma lista com números) aparece listado abaixo do campo, com o motivo. As chaves do contexto de teste também aparecem nas listas do editor de condições e do `{{`. Deixe o campo vazio para testar como um estudante anônimo; depois de mudá-lo, salve o arquivo (ou clique em **Aplicar alterações**) e o preview passa a usá-lo.

**A resposta de teste.** O editor nunca chama o serviço de uma ação. No inspetor da ação, em **Resposta de teste**, escreva o que o serviço responderia, como um objeto JSON: `{"success": true, "id": 12345}`. Abaixo do campo aparecem as chaves que a resposta dá ao curso e o que ficou de fora. Quando o estudante chega à ação no preview, abre-se uma janela com o serviço, os parâmetros já preenchidos e o aviso de que nenhum serviço foi chamado, e com essa resposta, que você pode mudar só para aquela vez (troque o sucesso por um erro para ver o outro caminho). Clique em **Continuar**: a chamada aparece em **Chamadas**, as chaves em **Estado** e a seta tomada em **Caminho**; **Voltar ao nó** permite testar outra resposta. Sem resposta de teste, a janela oferece `{}` e o estudante sai pela seta sem condição. A resposta de teste fica no `.egrx`, nunca no `.egf` nem numa exportação.

Sem chave, o preview funciona em modo reduzido: os textos com IA mostram "tentar de novo" e as avaliações da IA viram um painel em que você mesmo escolhe o resultado.

## 10. Vários idiomas

- **Idiomas do curso…** (no inspetor do curso): adicione idiomas (`pt`, `en`, `es`, `pt-BR`…). O idioma de origem é sempre o primeiro.
- O inspetor mostra e edita todos os textos num só idioma, escolhido na barra **Idioma dos textos**, logo abaixo do título do passo. É também o idioma dos títulos no mapa: trocar num troca no outro. Um ponto laranja marca o idioma em que algum texto do passo ainda está vazio, e cada campo traz ao lado do nome a etiqueta do idioma que está mostrando.
- No Preview, o idioma do estudante se escolhe no próprio player.

## 11. Publicar

Use **Exportar**, na barra de cima. A tela de exportação oferece dois formatos:

- **Curso (.egf)**: o curso como está, para o player, o plugin Moodle e a galeria.
- **Player (HTML)**: um arquivo HTML que roda o curso sozinho, sem servidor (as avaliações da IA viram o painel manual).

O arquivo é gravado ao lado do `.egrx`, com o mesmo nome (por exemplo, `meu-curso.egf`). Um curso ainda sem arquivo é salvo antes. Se já existir um arquivo com esse nome, o editor avisa, e ele só é substituído depois de **Substituir**. Exportar nunca altera o `.egrx`.

- Para publicar no Edukors, exporte o **Curso (.egf)**, envie o arquivo `meu-curso.egf` para o seu Google Drive e inscreva-o na seção "Galeria".
- Se preferir, envie o arquivo para o seu provedor de preferência.

## 12. O assistente de IA

O botão **Assistente de IA**, na ponta direita da barra de cima, abre o painel do assistente na ponta direita da janela, ao lado do mapa; clique de novo (ou no ✕ do painel) para fechá-lo. O assistente trabalha no curso da conversa: lê os passos, escreve, liga setas, traduz, valida, corrige e organiza o mapa. Com o editor de conteúdo aberto, o mesmo botão abre o assistente ao lado do texto, para trabalhar naquele texto (seção 5).

**Antes de usar.** O assistente responde com uma conta sua no **Claude Code** (Anthropic) ou no **Codex** (OpenAI), programas que você instala no seu computador. Em **Configurações → Assistente de IA**:

1. Em **Contas**, clique no ＋ (**Adicionar conta**), escolha o **Serviço de IA** (ao lado de cada um aparece se o programa está instalado), dê um **Nome da conta** e clique em **Adicionar e entrar**. A entrada acontece na página do serviço, no navegador. Se o programa não estiver instalado, a tela mostra o **Guia oficial** e o comando de instalação para o seu sistema (**Copiar comando**); depois de instalar, clique em **Verificar de novo**. O editor não instala nada sozinho.
2. Marque, à esquerda da conta, a que o editor vai usar. As contas valem para todos os apps EDUKORS do computador; trocar a conta começa uma conversa nova.

Abaixo das contas, valem só para este editor:

- **Instruções**: um texto que o assistente lê em toda conversa nova. Use-o para o que vale sempre: o público ("meus alunos são do 9º ano"), o tom ("informal, frases curtas"), hábitos de montagem ("termine cada seção com um quiz de 3 perguntas").
- **Servidores MCP**: ligam o assistente a outros serviços. O ＋ pede um **Nome** e o **Endereço (URL)** do servidor. Servidores que pedem login pela web não funcionam aqui.
- **Skills**: pacotes de instruções (uma pasta com um arquivo `SKILL.md`) que ensinam o assistente a fazer uma tarefa de um certo jeito. O ＋ adiciona uma skill a partir de um arquivo ZIP; a lixeira a exclui.

**Como pedir.** Escreva no campo de baixo e envie. Exemplos:

- "Revise o curso e corrija os erros de validação."
- "Crie um quiz de 3 perguntas sobre o passo selecionado."
- "Monte uma tarefa de escrita avaliada pela IA depois do sm3, com comentário."
- "Traduza os textos que faltam para o espanhol."
- "Crie um curso curto sobre frações para o 6º ano." (ele cria o curso numa aba nova)

Cada pedido leva junto o estado do curso na tela, com as alterações ainda não salvas, e o que estiver selecionado no mapa. Por isso, "este passo" quer dizer o passo selecionado.

**O ＋ do campo** oferece: **Adicionar arquivos** (anexar arquivos ao pedido), **Skills** e **Servidores MCP** (para pedir que ele use um deles neste pedido) e **Buscar na web** (ligado ou desligado).

**Os três modos** (no botão de modo, ao lado do modelo):

| Modo                          | O que acontece                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Revisar antes de aplicar** | O padrão. Cada alteração no curso espera num cartão, com **Detalhes**; clique em **Aprovar** ou **Recusar**.                                    |
| **Aplicar alterações**   | O assistente altera o curso na hora.                                                                                                 |
| **Planejar**            | O assistente lê o curso e propõe um plano, sem mudar nada. Para executar o plano, escolha outro modo e peça.                          |

Em qualquer modo, **cada alteração do assistente é um passo do desfazer**: ⌘Z desfaz a última. Quando ele quer usar um dos seus servidores MCP, pergunta antes: **Permitir**, **Permitir sempre** (nesta conversa) ou **Recusar**. O assistente não salva o arquivo do curso: salve você, com ⌘S, quando estiver contente.

**Perguntas do assistente.** Quando o pedido tem mais de um caminho (o ano escolar, o tamanho, os idiomas), o assistente pergunta num cartão com opções; escolha uma ou escreva outra resposta.

**Modelo e esforço.** No botão do modelo, ao lado do enviar, você escolhe entre os modelos que o serviço oferece e, quando o modelo permite, o **esforço**: mais esforço, respostas mais cuidadosas e mais lentas. A escolha fica guardada para cada conta.

**Uso da conta.** Abaixo do campo, uma barra mostra quanto da janela de uso da sua conta (**Limite da sessão**) já foi usado e quando ela renova. É o uso da sua conta no serviço, não do editor.

**Conversas.** As conversas são do curso: ficam guardadas dentro do `.egrx` quando você salva (por isso uma conversa nova também conta como alteração não salva). No alto do painel, **Conversas** abre o histórico do curso, por dia, com busca; clique numa para continuar. **Nova conversa** começa outra; a lixeira exclui uma conversa.

**Memória do curso.** Conforme vocês conversam, o assistente guarda sozinho um resumo curto do que importa para depois: o público, os objetivos, as decisões, as suas preferências. Ele lê esse resumo em cada pedido, também nas conversas novas, e a conversa mostra "Memória atualizada" quando ele muda. Você também pode pedir: "guarde isso na memória", "esqueça aquilo". Para ler, corrigir ou apagar, abra **Configurações → Este curso → Memória**. Ela fica no arquivo `.egrx`: salve o curso para não perdê-la, e lembre que quem receber o arquivo poderá lê-la. No `.egf` exportado ela não vai.

**Parar.** Enquanto o assistente trabalha, o botão de enviar vira **Parar**. As alterações já feitas ficam e podem ser desfeitas.

## 13. Atalhos

No Windows e no Linux, ⌘ e ⌃ correspondem a Ctrl, ⌥ a Alt e ⇧ a Shift.

| Atalho                  | Ação                                                         |
| ----------------------- | -------------------------------------------------------------- |
| ⌘S / ⇧⌘S             | Salvar / salvar como                                           |
| ⌘W                     | Fechar a aba do curso                                          |
| ⌃⇥ / ⌃⇧⇥           | Próxima aba de curso / anterior                               |
| ⌘Z / ⇧⌘Z             | Desfazer / refazer                                    |
| ⌫                      | Excluir o que estiver selecionado no mapa                      |
| ⌘D                     | Duplicar os passos selecionados                                |
| ⌘X / ⌘C / ⌘V         | Recortar, copiar e colar passos (de uma aba de curso para outra também) |
| ⌘A                     | Selecionar todos os passos                            |
| ⌘0                     | Enquadrar o grafo                                              |
| ⇧⌘L                   | Organizar o grafo                                              |
| ⇧⌘M                   | Abrir / fechar o painel de problemas                           |
| ⌘M / ⌘E / ⌘P         | Vista Mapa / EGF / Preview                                     |
| ⇧⌘P                   | Vista Preview com mapa                                         |
| ⌘,                     | Configurações                                         |
| ⇧⌘+ / ⇧⌘−           | Aumentar / diminuir o tamanho da fonte                         |
| ⌘B / ⌘I / ⌘K         | Negrito / itálico / link, no editor de conteúdo                |
| Esc                     | Limpar a seleção                                             |
