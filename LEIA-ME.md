# Valieri Odontologia — site

Página única, estática, sem build. Abre com duplo clique no `index.html` e sobe
para a hospedagem arrastando os arquivos.

> ## Antes de publicar, três coisas travam a entrega
>
> **1. Nome do responsável técnico e o número do CRO.** Estão como
> `NOME DO PROFISSIONAL` e `CRO/MS 0000` no bloco `.legal` do rodapé. A
> Resolução CFO-196/2019 e o Código de Ética Odontológica exigem que a
> publicidade traga nome e inscrição. **Não publique sem os números reais.**
>
> **2. Conferir, item por item, a seção "Tecnologia".** Escrevi escaneamento
> intraoral, radiografia digital, planejamento em 3D e cirurgia guiada porque é
> o conjunto que a clínica se posiciona por ter. Se algum não existir hoje,
> **tire** — anunciar recurso que não se tem é propaganda enganosa (CDC art.
> 37) e infração ética, e o paciente descobre na primeira consulta.
>
> **3. Conferir a lista de tratamentos e o horário.** Montei a lista pelo que é
> padrão numa clínica geral e o horário pelo "abre às 8h" do Google. Confirme
> com a recepção antes de subir.

---

## 1. A ideia do site

O diferencial da clínica é enxergar antes de tratar. Então a peça que atravessa
a página inteira é **uma arcada dentária escaneada, em resina transparente** —
a mesma coisa que o paciente vê na tela antes de qualquer decisão.

Ela não fica parada de enfeite: entra desfocada atrás do título, ganha foco
quando a leitura começa, gira conforme a página desce e vai encolhendo até
ficar no canto quando o texto precisa de espaço. Quem manda em tudo isso é um
número só — o quanto da página já foi rolada.

O texto do site é todo alinhado à esquerda **de propósito**: a metade direita é
o corredor por onde a arcada passa. (A primeira versão deixava a peça cruzar
para a esquerda no meio da página e a palavra "Ortodontia" sumia atrás de um
molar.)

## 2. O que trocar e onde

| O que | Onde | Quantas vezes |
|---|---|---|
| **WhatsApp** (dígitos) | `js/dados.js` → `whatsapp` | 1 — é a fonte de todos os links |
| ↳ cópia de segurança escrita à mão | `index.html`, seção "A clínica" e rodapé | 2 |
| **Telefone fixo** (dígitos) | `js/dados.js` → `telefone` | 1 — é a fonte |
| ↳ cópia de segurança escrita à mão | `index.html`, seção "A clínica" e rodapé | 2 |
| ↳ dados estruturados | `index.html`, bloco `application/ld+json` | 1 |
| **Nome do profissional e CRO** | `index.html`, bloco `.legal` | 1 |
| **Endereço** | `index.html`: seção "A clínica", link do mapa, rodapé e JSON-LD | 4 |
| **Textos das seções** | `index.html` | onde estiverem |
| **Analytics** | `js/dados.js` → `medicao.plausivel` | 1 |

### Por que o telefone aparece em mais de um lugar

Porque o site precisa funcionar **sem JavaScript** e o Google precisa ler os
dados estruturados **sem executar script**. Os números escritos à mão são a
cópia que aparece se o JS não carregar; quando ele carrega, o `main.js`
reescreve `href` e texto a partir do `dados.js` pela função `formataNumero()`.

### Os botões de tratamento

Cada item da lista tem um `data-zap-servico`. O `main.js` monta o link do
WhatsApp com o assunto já escrito, então a recepção recebe *"gostaria de saber
sobre implantes"* em vez de *"oi"*. Para acrescentar um tratamento, copie um
`<li>` e troque as duas palavras.

## 3. A arcada em 3D

- **De onde veio o modelo:** um escaneamento anatômico de domínio científico
  (BodyParts3D / DBCLS), em `models/arcada.glb`. Créditos e licença em
  `CREDITOS.md` — e sim, **a licença tem exigências**; leia antes de vender.
- **O que foi feito com ele:** o arquivo original tinha as duas arcadas em STL
  de 1,9 MB. Um script separou a arcada superior, soldou os vértices e gravou
  em GLB **sem as normais** — elas são recalculadas quando a página carrega, e
  só isso tirou um terço do arquivo. Resultado: **273 KB, 23 mil triângulos**.
- **O Three.js está aqui dentro**, em `js/tres.js` (461 KB, ~119 KB comprimido
  pelo servidor). É um pacote gerado só com as peças que este site usa — não é
  a biblioteca inteira e **não depende de CDN nenhum**.
- **O carregador do modelo tem 25 linhas**, dentro do `arcada.js`. O
  `GLTFLoader` oficial sozinho pesaria mais do que o trecho que lê exatamente o
  arquivo que o nosso conversor escreve.
- **O brilho do plástico** vem de um ambiente pintado em canvas 2D (um degradê
  e dois refletores) convertido em mapa de reflexo. Sem baixar HDRI nenhum.

### Quando o 3D não roda

Em três degraus, e o site continua de pé em todos:

| Situação | O que acontece |
|---|---|
| Tela com menos de 720 px | nada é baixado — não vale 750 KB para uma peça do tamanho de uma moeda |
| Sem WebGL, ou o modelo não baixa | o canvas fica invisível e a **aura em CSS** segura o fundo sozinha |
| `prefers-reduced-motion` | a arcada continua respondendo ao scroll (isso responde a *mim*), mas para de flutuar sozinha |
| Aba escondida | o laço para de vez |

## 4. Detalhes que costumam morder

**O `.htaccess` começa com ponto.** A maioria dos programas de FTP esconde
arquivos assim. Se ele não subir, o site perde HTTPS forçado, cache, cabeçalhos
de segurança, a página de erro **e a compressão** — sem ela o `tres.js` vai
inteiro, 461 KB em vez de 119 KB.

**O `dados.js` não pode ficar em cache longo.** Regra específica no `.htaccess`.
Telefone é o dado que mais muda de última hora e o único que, desatualizado,
custa uma consulta.

**`filter: blur()` mantém uma camada de composição ligada para sempre.** Quando
o desfoque da arcada chega a zero, a propriedade sai da folha de estilo em vez
de ficar em `blur(0px)`.

**O domínio hoje aponta para um Google Sites** com "Página em construção". Ao
publicar, lembre de trocar o apontamento — e de avisar a clínica que o endereço
antigo sai do ar.

## 5. O que o CFO não deixa, e que por isso não existe neste site

Isto não é limitação: é argumento de venda. O site foi escrito dentro da
**Resolução CFO-196/2019**.

- **Sem antes e depois.** A resolução permite divulgar diagnóstico e resultado,
  mas proíbe o "durante", exige nome e CRO de **quem executou** e autorização
  do paciente por escrito — e a divulgação cabe ao profissional, não à pessoa
  jurídica. Numa página institucional de clínica, o caminho seguro é não ter.
- **Sem depoimento de paciente.** Elogio a resultado vira promessa implícita de
  resultado, que é infração ética.
- **Sem preço, sem "a partir de", sem promoção, sem parcelamento.**
- **Sem promessa de resultado** em nenhuma frase. Por isso o site fala do
  *processo* ("você vê o plano antes"), nunca do desfecho.

## 6. Publicar na Hostinger

1. Gerenciador de Arquivos → `public_html`.
2. Suba **o conteúdo** da pasta, não a pasta.
3. Confirme que o `.htaccess` subiu (arquivos ocultos ligados).
4. Abra `valieri.com.br/qualquer-coisa` e veja se o 404 aparece com estilo — é
   o teste rápido de que o `.htaccess` está no ar.
5. Cole o link num WhatsApp de verdade e veja se a miniatura aparece.

## 7. O que foi tentado e descartado

**Aparelho transparente por cima dos dentes, em malha dupla.** A ideia era
desenhar a arcada duas vezes: dentes opacos e uma casca transparente por cima,
1,05× maior. Não funcionou: a casca escalada a partir do centro não infla, ela
**desloca** — e o resultado foi um fantasma cinza atrás dos dentes, com cara de
bug de renderização, não de alinhador. A solução veio de perceber o óbvio: um
alinhador **é** uma casca transparente com o formato dos dentes. Uma malha só,
em resina transparente, resolve — e ainda custa metade do desenho.

**Reduzir o modelo para 12 mil triângulos.** Ficou com os dentes corroídos e
lombudos. Numa clínica que se vende por precisão digital, um dente mal
modelado diz o contrário do texto ao lado dele. Voltou para 23 mil, que custa
133 KB a mais e vale cada um.

**Copiar a estética do site atual da clínica.** Não havia o que copiar: o
endereço `valieri.com.br` está com um Google Sites escrito "Página em
construção", com o endereço e os telefones e nada mais. O que foi aproveitado
dali foram exatamente esses dados.
