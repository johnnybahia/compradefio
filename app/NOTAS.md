# Notas / pendências do projeto Marfim

Anotações de coisas a acompanhar/melhorar (não são bugs — são decisões e
pendências que valem manter à vista).

## Versão do programa (regra: TODA atualização muda a versão)

Uma faixa **"Versão x.y.z · atualizado em dd/mm/aaaa"** aparece logo acima do
programa (tela de login e app; some na impressão). Serve pra conferir, depois
de cada atualização, se a versão certa é a que está rodando — se a faixa não
mudou, a publicação (nova versão da implantação do Web App) não pegou ou a
página está em cache (Ctrl+F5).

**A cada atualização, no mesmo commit:**
1. Subir `CONFIG.VERSAO` e `CONFIG.VERSAO_DATA` em `app/Config.gs` (fonte única;
   `doGet`, em `Codigo.gs`, repassa pro `Index.html`).
2. Acrescentar a linha no histórico abaixo (a mais nova em cima).

Numeração: correção/ajuste pequeno sobe o 3º número (1.0.0 → 1.0.1);
funcionalidade nova ou regra alterada sobe o 2º (1.0.1 → 1.1.0); mudança grande
de estrutura sobe o 1º (1.1.0 → 2.0.0).

### Histórico de versões

| Versão | Data | O que mudou |
|---|---|---|
| 1.7.1 | 01/12/2026 | Correção do **saldo atual** quando o item tem vários lançamentos na **mesma data/hora** no ESTOQUE (gravados no mesmo segundo, ou só com data): valia o primeiro do empate, agora vale o último (linha mais abaixo). Afetava Análise de Compra, reabertura de pedido e Programação de Embarque — ex.: 4562 mostrava 3 kg, real -18 (59 itens na Bahia). Consulta Estoque: no empate, o último lançamento aparece em cima. |
| 1.7.0 | 18/11/2026 | Coluna **Máquinas** oculta em todas as telas, relações e relatório de compra (o dado continua gravado). Análise de Compra ganha a coluna **Data lançada em**: data/hora da última alteração da data limite na Programação de Embarque (vazia se item reaberto ou sem carimbo). |
| 1.6.0 | 13/11/2026 | Tingimento, marcar prioridade: aviso quando a data da prioridade é o **mesmo dia da solicitação** (ou já passou); o usuário pode manter a data ou voltar e trocar. |
| 1.5.1 | 11/11/2026 | E-mail de Tingimento Urgente: coluna "Item" passa a se chamar **COR** e sai em destaque (fonte grande, negrito, fundo vermelho claro), pois é o que precisa de urgência. |
| 1.5.0 | 11/11/2026 | Programação de Embarque: cor **sem descrição** só entra na lista com estoque **negativo**; com estoque 0 ou positivo sai (e a data salva, se houver, é apagada pela limpeza normal). |
| 1.4.1 | 11/11/2026 | Texto de "sem descrição" (sem cadastro na ASSOCIAÇÃO / cadastrado, sem descrição na produção), na Programação de Embarque e na Análise de Compra: com fio 0 ou negativo, ganha destaque em vermelho e negrito pedindo para confirmar a situação. |
| 1.4.0 | 11/11/2026 | Programação de Embarque: lista ordenada pelo **menor total** (estoque + em viagem + solicitado); **vermelho** quando o total é ≤ 15 kg (ou estoque 0); nova coluna **Atualizado em** (data do último lançamento no estoque) antes de Cor; item sem descrição pede confirmação ao informar a data e mostra alerta quando negativo; aviso em destaque no texto de ajuda sobre fio 0/negativo e item sem descrição. |
| 1.3.0 | 06/11/2026 | Programação de Embarque: **todo estoque 0 sai em vermelho**, nas duas filiais (Ceará e Bahia), cada uma com o seu próprio estoque — corrige o entendimento das versões 1.2.0/1.2.1, que só marcavam quando o estoque era 0 também na outra filial. Estoque 0: primeiro as cores com descrição, depois as sem descrição, logo abaixo dos negativos; o restante segue como antes. Não lê mais o estoque da outra unidade. |
| 1.2.1 | 06/11/2026 | Programação de Embarque: a regra "com descrição primeiro" passa a valer para **todo estoque 0**, não só o zerado nas duas filiais. Ordem: negativos → zerado nas duas (vermelho) com descrição → sem descrição → estoque 0 só aqui (amarelo) com descrição → sem descrição → restante. Antes, no bloco amarelo, cores sem descrição ficavam misturadas às com descrição. |
| 1.2.0 | 06/11/2026 | Programação de Embarque: cor com **estoque 0 nas duas filiais** (só o saldo do estoque, sem em viagem/solicitado; item da outra filial casado como em "comparar estoque entre unidades") passa a sair em **vermelho**, mesmo sem saldo negativo. Ordem: negativos → estoque 0 nas duas filiais **com descrição** → estoque 0 nas duas filiais **sem descrição** → amarelos (cada bloco na ordem de antes). Sem par na outra filial, saldo vazio ou falha ao ler a planilha dela = não marca. Quem entra na lista não mudou. |
| 1.1.0 | 05/11/2026 | Relatório e PDF do e-mail: linha que é resíduo de embarque parcial sai marcada com o selo **SALDO** (borda preta, sem depender de cor) ao lado do item e, sob o total, "saldo de X · já saiu Y", mais uma legenda no rodapé — na tela, na impressão da lista pendente e no PDF. Antes o resíduo parecia pedido novo e era tingido de novo. Não aparece no bloco de embarque (ali a linha é o que saiu) nem na impressão da aba Tingimento (continua sem selos). |
| 1.0.1 | 23/10/2026 | Relatório: o mesmo item lançado duas vezes no MESMO embarque (pedidos diferentes) não é mais somado numa linha só — aparece uma linha por linha da aba EMBARQUES, na tela e na impressão, igual à lista de embarque (antes, a conferência dava uma entrada única no estoque e a outra linha ficava pendente do embarque). |
| 1.0.0 | 15/10/2026 | Primeira versão numerada. Inclui: data de embarque reabre em branco quando entra consumo novo depois de pedido pendente ou em viagem (Análise, ↻ e Programação, com selo "novo pedido"); Programação de Embarque com colunas Em viagem e Solicitado e lista/cor por estoque + em viagem + solicitado (cálculo interno). |

## Numeração de embarque (ajuste pontual)

Pedido: o próximo embarque confirmado deve sair como **985 no Ceará** e
**1472 na Bahia**. Isso muda o VALOR INICIAL usado quando a unidade nunca
confirmou nenhum embarque (`NUMERO_EMBARQUE_INICIAL_POR_UNIDADE`, em
`Embarque.gs`) — mas como as duas unidades já confirmaram embarques antes
(a Bahia já ia no nº 4), a Propriedade do script `NUMERO_EMBARQUE_MANUAL_<UNIDADE>`
já existe e tem prioridade sobre esse valor inicial. **É preciso ajustar na
mão uma vez**: tela Confirmar Embarque → link "ajustar" ao lado de "Próximo
número de embarque nesta unidade" → digitar 985 (Ceará) ou 1472 (Bahia) →
Salvar. Depois disso, a sequência segue sozinha (ver `definirProximoNumeroEmbarque`).

## Regra fixa: nada de valor CRU de célula na resposta ao navegador

Toda função chamada pela tela (`chamar('X', ...)` em `App.html`) tem que
devolver só **texto, número, booleano ou null**. Valor cru de célula — `Date`,
erro de fórmula (`#REF!`, `#N/A`, `#VALUE!`), data corrompida — faz a
serialização do `google.script.run` **devolver a resposta inteira nula**, e a
tela morre com *"O servidor não devolveu resposta em X"*. Como isso depende do
conteúdo da planilha, o sintoma aparece **numa unidade só** (foi a Bahia, nas
duas vezes) e engana: parece implantação desatualizada, mas não é.

Use sempre os conversores de `Consultas.gs`:

| Conversor | Para |
|---|---|
| `_textoCelula(v)` | qualquer texto (item, NF, tipo de fio, observação…) |
| `_numeroCelula(v)` | quantidade, saldo, volumes (não-número vira `''`) |
| `_soData(v)` | data (dd/MM/aaaa) |
| `_dataHoraCelula(v)` | carimbo de tempo (dd/MM/aaaa HH:mm) |
| `_itemDeCelula(v)` | código do item (recupera o que virou data: 01/01/5108 → 5108/1) |

Exceção conhecida e proposital: `_lerLotesFioCru` guarda a `NF` **crua**,
porque é esse valor que casa com as baixas/ajustes já gravados na planilha —
ela vira texto só na saída (`listarEstoqueFioCru`, `_consumoCruPorItens`).
Quem repetir esse padrão, marque a linha com `// cru de propósito`.

## Regra fixa: saldo atual = ÚLTIMO lançamento, mesmo com data/hora repetida (v1.7.1)

O ESTOQUE grava vários lançamentos do mesmo item no **mesmo segundo** (ex.:
4562, quatro saídas da C46 em 17/11/2026 09:56:34: 3 → -2 → -5 → -18), e os
lançamentos antigos (2023–2025) só têm a data (00:00:00). Comparar com `>`
fazia o saldo ficar com o **primeiro** do empate (3 em vez de -18) — compra
calculada errada. Regra: maior data; no empate, a linha **mais abaixo** na
planilha (o laço segue a ordem da aba, então basta `>=`). Vale para
`listarItensParaAnalise`, `_itensReabertos`, `_saldoAtualPorItem` e
`_saldoPorItemUnidade` (este já usava `>=`); a Consulta Estoque desempata pelo
índice da linha. Conferido no CSV da Bahia (35.923 linhas): a última linha de
cada item é sempre a de maior data — se alguém **reordenar a aba ESTOQUE**,
essa premissa cai.

**Compras já geradas antes da 1.7.1 não se corrigem sozinhas** (o SALDO fica
gravado em PENDENCIA_COMPRA): na Bahia, revisar 5305/1 RECICLADO (mostrava 82,
real 45), 4562 (3 / -18), 4124 (0,03 / -2,97), 4539 (7 / 22) e 5414
BRILHANTE (11 / 9).

## Cancelamento / reversão de procedimentos (IMPORTANTE)

**Princípio:** toda ação que gera efeito real (baixa de estoque, envio de
e-mail, gravação que muda saldo) deveria ter um caminho de **cancelar/desfazer**
no próprio sistema — ou, no mínimo, um aviso claro + registro de quem fez e
quando. Hoje isso ainda não está uniforme. Mapa da situação atual:

| Procedimento | O que faz | Dá pra desfazer hoje? |
|---|---|---|
| **Confirmar Embarque** | Baixa fio crú + baixa lista pendente + grava em EMBARQUES + e-mail (PDF) | ✅ **Sim** agora — botão "Cancelar embarque" (por número, no histórico): estorna o crú (baixa compensatória a partir do instantâneo `EMBARQUE_ESTORNO`), devolve os itens à pendência, marca CANCELADO e (opcional) manda e-mail de cancelamento. O e-mail original não volta. Marcando **"era embarque duplicado"**, os itens NÃO voltam à pendência (a mercadoria saiu uma vez só). |
| **Enviar urgência** (Tingimento) | Escreve "URGENTE" na observação + e-mail | ✅ **Sim** agora — botão "limpar urgência" por item (master e Programação) tira o "URGENTE" da observação. O e-mail já enviado não volta. |
| **Enviar Pedido de Fio** (e-mail) | Envia PDF + avança o nº do pedido | E-mail não "desenvia"; não mexe na lista pendente (nada a reverter nos dados). |
| **Gerar compra** (Análise) | Grava/atualiza PENDENCIA_COMPRA | ✅ Dá pra remover item a item ou zerar a lista. |
| **Quantidade Tingida** | Baixa fio crú | ✅ "Corrigir" ajusta pela diferença (credita de volta). |
| **Ajuste de saldo / lote de fio crú** | Ledger append-only | ✅ Novo ajuste compensa; histórico preservado. |
| **Encerrar NF** (NFs Zeradas) | Marca a NF de fio crú como CANCELADA (sai do estoque e das listas) | ✅ Sim — ↺ em Estoque Fio Crú (na unidade da NF); grava quem e quando. A última NF do tipo não pode ser encerrada. |

**Feito:**
1. ✅ **Cancelar embarque confirmado** — `cancelarEmbarque` + instantâneo
   `EMBARQUE_ESTORNO` gravado na confirmação. Reverte crú e pendência com
   precisão. Embarque já "chegou" não pode ser cancelado por aqui.
2. ✅ **Limpar urgência** — `limparUrgenciaTingimento`.

## Edição na Confirmar Embarque não aparecia pra outros usuários (resolvido)

Reportado: quando um usuário editava algo na tela **Confirmar Embarque**
(quantidade a confirmar, observação, marcar "completo"), a edição **não
ficava visível** pra mais ninguém — nem pro master. Causa: só o campo
**Volumes** era salvo na hora (`salvarVolumesItem`); os outros três campos
existiam **só no navegador de quem digitou** — em memória, no JavaScript da
página — e só iam pra planilha no momento do clique final em "Confirmar
Embarque". Recarregar a página, ou qualquer outra pessoa abrindo a mesma
tela, via só o valor original (o total já tingido), como se nada tivesse
sido digitado.

**Corrigido:** dois campos novos em `PENDENCIA_COMPRA`
(`EMBARQUE_QTD_RASCUNHO`, `EMBARQUE_OBS_RASCUNHO`) guardam esse rascunho
**compartilhado** — `salvarRascunhoEmbarque` (Consultas.gs) grava assim que
o usuário sai do campo (quantidade) ou desmarca/marca "completo"/edita a
observação, igual já acontecia com Volumes. A tela relê esses campos toda
vez que carrega (`obterListaFioParaTingir`, FioCru.gs) e pré-preenche com o
rascunho, se houver — senão cai no padrão de sempre (o total tingido). As
duas colunas são limpas sozinhas quando o item é confirmado (a linha some) ou
sobra parcial depois de um embarque (`_baixarPendenciaCompraPorEmbarque`,
Embarque.gs — a linha continua mas o rascunho da rodada anterior não faz
mais sentido pro resíduo).

**Limite conhecido:** isso resolve "a edição sumia/não aparecia para
ninguém" — mas não é tempo real. Se dois usuários estiverem com a tela
aberta AO MESMO TEMPO, um só vê a edição do outro ao recarregar a tela (ou
trocar de aba e voltar), não instantaneamente enquanto ambos olham a
mesma tela ao mesmo tempo. Avaliar isso só vale a pena se virar problema de
verdade na prática (duas pessoas mexendo na mesma tela ao mesmo tempo).

## Tipo de fio "congelado" desatualizando a baixa de fio crú (resolvido)

Reportado: item "…/1 RECICLADO" saiu como **"Fio Reflex 2x167/48"** no PDF de
confirmação de embarque, quando a BASE TINGIMENTO já tinha um padrão certo
(`/1 RECICLADO` → "Fio Reflex Reciclado 2x167/48") pra ele. Testado com os
dados reais da BASE TINGIMENTO: o casamento por padrão (mais comprido vence)
**já dava o resultado certo** — o problema não era a planilha.

**Causa:** `PENDENCIA_COMPRA.TIPO_FIO` é um **instantâneo**, gravado uma vez
quando o item foi analisado ("Gerar compra") — nunca mais recalculado depois
disso. Se alguém cadastra um padrão novo/mais específico na BASE TINGIMENTO
DEPOIS que um item já tinha sido analisado, esse item fica pra sempre com o
tipo antigo (errado) até ser reanalisado. `Confirmar Embarque` e
`Quantidade Tingida` liam esse valor gravado — e pior no segundo caso: a
baixa do fio crú saía do lote **errado** (do "Fio Reflex" em vez do "Fio
Reflex Reciclado"), não só o nome no relatório.

**Corrigido:** novo `_tipoFioAtualDoItem` (Tingimento.gs) — sempre prefere o
casamento **ATUAL** contra a BASE TINGIMENTO; só cai no valor gravado em
`PENDENCIA_COMPRA.TIPO_FIO` quando o item não bate com **nada** hoje (ex.:
código atípico). Usado em `_confirmarEmbarqueManualInterno` (Embarque.gs) e
`_tipoFioDoItemPendente` (FioCru.gs, usado por `registrarQuantidadeTingida`
e `corrigirQuantidadeTingida`) — a checagem de "o item ainda está na lista
pendente?" continua existindo, só o VALOR do tipo de fio é que passou a ser
sempre o de hoje.

## "Você não tem permissão para acessar o documento solicitado" (diagnóstico + erro mais claro)

Esse erro é do próprio Google Apps Script (`SpreadsheetApp.openById` recusado)
— acontece quando a conta que roda o sistema (a que fez a implantação do Web
App, "Executar como: eu") **perde acesso** a alguma planilha: ela foi movida
de pasta, teve o compartilhamento removido, ou foi excluída.

**Pega quem não espera:** algumas tabelas são *universais* — moram sempre na
planilha da **unidade padrão** (Ceará), mesmo quando a ação é da **outra**
unidade:

| Tabela | Por quê é universal | Onde mora por padrão |
|---|---|---|
| `USUARIOS` (login) | mesma senha vale nas duas unidades | unidade padrão (ou `SPREADSHEET_ID_AUTH`) |
| `ASSOCIACAO_FIO_CRU` | a nomenclatura de fio é a mesma nas duas empresas | unidade padrão (ou `SPREADSHEET_ID_ASSOCIACAO_FIO_CRU`) |
| `MAPA_FIO_CRU` (aprendizado de NF) | idem | unidade padrão |
| `EQUIVALENCIA_UNIDADES` | precisa ver as duas unidades pra comparar | unidade padrão (ou `SPREADSHEET_ID_EQUIV_UNIDADES`) |

Foi exatamente isso que causou o erro **ao confirmar um embarque da Bahia**:
`_baixarFioCru` → `_resolverTipoFioEstoque` → lê `ASSOCIACAO_FIO_CRU`, que
mora na planilha do **Ceará** — se o acesso a ELA falhar, uma ação inteiramente
da Bahia quebra com um erro que parece não ter nada a ver.

**Corrigido:** `_ss()` (Db.gs) agora captura esse erro e relança com o nome
da planilha que falhou (unidade ativa, ou o rótulo passado por quem chamou —
ex.: *"associação de fio crú (unidade padrão) — lida mesmo confirmando
embarque/tingimento de OUTRA unidade, porque é universal"*), os últimos 8
dígitos do ID, e o que checar. A causa raiz (permissão da planilha em si) só
se corrige no Google Drive — verifique se a conta da implantação ainda é
**editora** das planilhas de `SPREADSHEET_ID_CEARA`/`SPREADSHEET_ID_BAHIA` e
de qualquer uma das universais acima que estiver configurada.

## "Chegada" de embarque casando com NF errada (resolvido)

A Análise de Compra confere sozinha se um embarque pendente já chegou:
procura, na aba ESTOQUE, um lançamento cuja NF **contenha** o número do
embarque. Era literal demais — reportado pelo usuário: embarque nº **983**
aberto, e uma NF **15983512** (que nada tem a ver) foi marcada como
"chegou" só porque "983" aparece no meio dela.

Corrigido em `_nfCasaComEmbarque` (`Embarque.gs`): agora só casa quando o
número do embarque aparece na NF como um **bloco de dígitos separado** —
ladeado por início/fim de texto ou por algo que não é dígito (espaço,
traço...) — nunca embutido dentro de outro número maior. Cobre três casos:
NF **igual** ao número do embarque; NF que **começa** por ele seguida de
algo que não é outro dígito (typo do tipo "983-A"); e NF **composta por
partes separadas por espaço**, tipo "91735 983 06", onde o número do
embarque é uma das partes, em qualquer posição (não precisa ser a
primeira). "9834" ou "15983512" continuam não casando — são outros
números, mesmo com os mesmos dígitos embutidos.

(Ajuste posterior: a versão inicial só casava quando o número do embarque
vinha logo no INÍCIO da NF — não reconhecia o caso de NF composta com
espaço, tipo "91735 983 06", onde "983" está no meio. Generalizado pra
checar bloco de dígitos separado em qualquer posição.)

**Se algum embarque já foi marcado "CHEGOU" errado por essa falha**, é preciso
corrigir na mão: aba `EMBARQUES`, coluna SITUAÇÃO da linha afetada, apagar
"CHEGOU" — a próxima análise volta a contar esse embarque como em viagem.

## Clique duplo na Confirmação de Embarque (resolvido)

Aconteceu de verdade (Bahia, embarques nº 3 e nº 4): o usuário confirmou, não
percebeu que tinha dado certo — o envio leva alguns segundos — e confirmou de
novo. Resultado: dois números de embarque, o mesmo item contado **duas vezes
como "em viagem"**, a mão de obra cobrada em dobro (R$ 3.136,16 × 2) e um
segundo e-mail com o relatório errado (tudo sob "tipo de fio não
identificado", porque os itens já tinham saído da lista pendente).

Três barreiras, nesta ordem:

1. **Tela** — o botão trava no primeiro clique ("Confirmando…") e o modal de
   confirmação só aceita uma resposta (`respondido`), então repique de toque
   não dispara duas vezes.
2. **Trava de execução** (`_travaEmbarque`, LockService) — dois cliques quase
   simultâneos não rodam em paralelo; o segundo espera e cai na barreira 3.
3. **Servidor** (`_conferirEmbarqueDuplicado`) — recusa quando (a) o mesmo
   conjunto item+quantidade foi confirmado há menos de 30 min nesta unidade,
   ou (b) **nenhum** dos itens está mais na lista pendente. A mensagem começa
   com `DUPLICADO:` e a tela oferece "Confirmar mesmo assim" (`confirmarDuplicado`)
   para o caso legítimo de uma segunda remessa igual.

> Observação geral: **e-mail enviado não volta.** O máximo que dá é mandar uma
> mensagem de cancelamento/retificação. Por isso, idealmente, toda ação com
> e-mail confirma antes (já é assim em Embarque e Urgência).

## Item de FIO_CRU_BAIXAS aparecendo como data, ex. "01/01/4313" (resolvido)

Reportado pelo usuário na tela "Histórico de baixas": um item com código tipo
"4313/1" apareceu como **"01/01/4313"**. Mesma causa-raiz de outros bugs já
documentados aqui — o Sheets converte sozinho um código "puro" desses em
`Date` ao gravar, a menos que a coluna esteja travada em texto puro
(`.setNumberFormat('@')`).

Isso já tinha sido resolvido em `PENDENCIA_COMPRA`, mas **não** em
`FIO_CRU_BAIXAS` — e ali o estrago é maior que estético: a coluna ITEM desse
razão é comparada por texto em três lugares para achar as baixas de um item
(`_ajustarBaixaFioCru` — crédito de correção, `_consumoCruPorItens` — tabela
de consumo de fio crú no PDF de confirmação de embarque, `_tingidoPorItem` —
"já tingido" mostrado em várias telas). Um ITEM corrompido em `Date` falha
**silenciosamente** em todas essas comparações: a baixa continua lá, só não é
mais encontrada por quem procura por ela.

Corrigido em `FioCru.gs`:

- `_lerBaixasFioCru()` — wrapper de leitura que reconstrói o ITEM (mesma
  lógica de `_itemDeCelula`, já usada em `PENDENCIA_COMPRA`) antes de qualquer
  uso. Substituiu a leitura direta (`lerRegistros(CONFIG.SHEETS.FIO_CRU_BAIXAS)`)
  em todos os pontos que leem essa aba, incluindo `listarBaixasFioCru` (a
  função por trás da tela do print reportado).
- `_prepararFioCruBaixas()` — abre a aba já travando a coluna ITEM em texto
  puro (mesmo padrão de `_prepararAbaCompra`), usada em todo ponto que grava
  nessa aba (baixa por tingimento, correção de baixa, cancelamento de
  embarque), para não corromper de novo daqui pra frente.

**Baixas já gravadas com o ITEM corrompido continuam corrompidas na planilha**
(a leitura reconstrói na hora de exibir/comparar, mas não reescreve a
célula) — funciona normalmente, só não é "texto puro" se alguém abrir a
planilha direto e olhar a célula.

## Corrigir Volumes/observação na Confirmar Embarque deixava a borda vermelha, sem dizer por quê (resolvido)

Reportado: usuário corrige os volumes de um item direto na tela Confirmar
Embarque (pra consertar um erro digitado antes, sem precisar voltar na
Quantidade Tingida) e o campo fica com a borda vermelha — sem nenhuma
mensagem explicando o motivo.

Duas causas, as duas em `Consultas.gs`:

1. `salvarVolumesItem`, `salvarCampoTingimento` e `salvarRascunhoEmbarque`
   gravam direto em `PENDENCIA_COMPRA` sem antes garantir que a coluna
   existe. Toda outra função que escreve nessa aba já chama
   `_prepararAbaCompra` antes (ver `Embarque.gs`, `Analise.gs`,
   `Migracao.gs`) — essas três eram exceção. Numa planilha mais antiga, de
   antes de `VOLUMES`/`EMBARQUE_QTD_RASCUNHO`/`EMBARQUE_OBS_RASCUNHO`
   entrarem no esquema (e que ainda não passou por nenhuma ação que rode a
   migração), a gravação falhava com "Coluna não encontrada". Corrigido:
   as três agora chamam `_prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA)`
   antes de gravar, como as demais.
2. Mesmo com a gravação falhando por outro motivo qualquer (sessão expirada,
   valor inválido etc.), o campo só ficava vermelho — `salvarVolumes`
   (`App.html`) chamava `tratarErro(err)` mas descartava o retorno, então a
   mensagem nunca aparecia em lugar nenhum. Corrigido: a mensagem agora
   aparece no aviso da tela (Quantidade Tingida ou Confirmar Embarque, a que
   estiver ativa) e também como dica ao passar o mouse no campo.

## Relatório: manter a "Data de solicitação" nos itens já embarcados (resolvido)

Pedido do usuário: no Relatório, o item que já foi embarcado (mas ainda não
chegou) perdia a "Data de solicitação" — a coluna ficava em branco assim que
o embarque era lançado.

Causa: essa data vem de `PENDENCIA_COMPRA.GERADO_EM`, e o item **sai** de
`PENDENCIA_COMPRA` na hora do embarque (`_baixarPendenciaCompraPorEmbarque`).
O Relatório continua mostrando o item em viagem lendo direto de `EMBARQUES`
(`_montarLinhasRelatorio`, ramo "faltantes"), mas essa aba nunca guardou a
data — a linha sempre gravava `dataSolicitado: ''`.

Corrigido do mesmo jeito que já resolve o problema idêntico com VOLUMES: a
aba `EMBARQUES` ganhou uma coluna nova, `SOLICITADO_EM` (migração automática
via `_prepararEmbarques`, não afeta abas antigas). `_registrarEmbarqueEDarBaixa`
grava ali o `GERADO_EM` de cada item, lido em `PENDENCIA_COMPRA` **antes** da
baixa acontecer. `_embarquesEmViagemPorItem` passa a expor essa data por
remessa, e o Relatório usa ela em vez do texto vazio.

Efeito colateral encontrado e corrigido: a ordenação do Relatório (pendente
antes de embarcado) usava "tem data de solicitação" como um substituto do
status — só funcionava porque, até aqui, item embarcado NUNCA tinha essa
data. Passou a comparar `status` de verdade (`'pendente'` vs `'embarcado'`),
já que agora as duas listas podem ter a data preenchida.

## "101 LAVADO" sem tipo de fio associado (resolvido)

Reportado: item "101 LAVADO" (101 é código puramente numérico, igual
poliéster) não saía com NENHUM tipo de fio — nem na tela, nem na baixa de
fio crú.

Causa: existe uma reserva pro poliéster (que, diferente dos outros tipos,
não tem sufixo no código — ex.: "5233", "106") usada quando o código do
item é **só números** e nenhum padrão da BASE TINGIMENTO bateu (ver
`_lotesTingimentoDoItem`/`_criarCalculadoraTingimento`, em `Tingimento.gs`).
Essa reserva exigia o código **puramente** numérico — "101 LAVADO" tem a
palavra "LAVADO" a mais, então não é só-número (não cai na reserva) e não
bate em nenhum padrão da BASE TINGIMENTO (não tem "/1", "reciclado" etc.)
— fica sem tipo nenhum.

Corrigido: a reserva do poliéster agora aceita opcionalmente o sufixo
"lavado" (ex.: "101 lavado", "205 lavado"...). Um código numérico
ESPECÍFICO que precise de um tipo PRÓPRIO (ex.: "102 lavado", que já tinha
um caso especial cadastrado — ver `_CASOS_ESPECIAIS_TINGIMENTO`, em
`FioCru.gs`) continua funcionando normalmente: esse caso é checado ANTES
da reserva do poliéster e sempre vence.

## "Prosseguir com a compra" quebrava com erro de nº de colunas (resolvido)

Erro reportado ao clicar em "Prosseguir" na Análise de Estoque:
`O número de colunas nos dados não corresponde ao número de colunas no
intervalo. Os dados têm 17, mas o intervalo tem 19.`

Causa: `RELACAO_COMPRA_HEADERS` (`Analise.gs`) cresceu de 17 para 19 colunas
nesta sessão (ganhou `EMBARQUE_QTD_RASCUNHO` e `EMBARQUE_OBS_RASCUNHO`, do
rascunho compartilhado da Confirmar Embarque), mas `gerarRelacaoDeCompra`
— a função por trás do botão "Prosseguir" — ainda montava cada linha nova
como um array fixo de 17 posições. O `setValues(...)` já usava
`RELACAO_COMPRA_HEADERS.length` (19) pro tamanho do intervalo, então toda
gravação quebrava com esse erro.

Corrigido: a linha passa a incluir as duas colunas novas (vazias — o
rascunho nasce vazio, igual já acontece em `removerItemPendente` e
`_baixarPendenciaCompraPorEmbarque`). Adicionado `teste15.js`, que verifica
genericamente que qualquer linha gravada em `PENDENCIA_COMPRA` tem
exatamente o número de colunas de `RELACAO_COMPRA_HEADERS` — pra pegar essa
classe de erro de novo se o cabeçalho crescer no futuro e algum ponto de
gravação for esquecido.

## "Chegadas a confirmar" — pergunta quando o casamento NF↔embarque não é claro

Pedido do usuário, olhando um caso onde a NF tinha o número do embarque no
meio de um texto composto (ex.: "91735 983 06", separado por espaço): "na
dúvida, abre uma janela perguntando... assim como faz com a Associação."

Até aqui, `_atualizarChegadasEmbarque` só decidia sozinho: ou o casamento
(bloco de dígitos isolado — ver a entrada acima, "'Chegada' de embarque
casando com NF errada") batia e marcava CHEGOU, ou não batia e o caso era
simplesmente ignorado — mesmo quando havia um sinal razoável (número
presente, só não isolado) que merecia uma segunda opinião.

Agora, dois casos que ANTES eram descartados direto viram uma dúvida em vez
de uma decisão silenciosa:
- o número do embarque aparece na NF, mas **embutido** dentro de um número
  maior (não é um bloco isolado — ex.: "983" dentro de "15983512");
- a NF bate (bloco isolado) com **mais de um** embarque pendente ao mesmo
  tempo — não dá pra saber qual dos dois é.

Mesma ideia do painel "Itens novos cadastrados na Associação" (pergunta
quando não tem certeza), mas **sem memorizar a resposta** — pedido explícito
do usuário: "Nenhum desses" só tira da tela naquele momento; se o embarque
continuar em aberto, a mesma dúvida volta a aparecer na próxima vez que a
Análise rodar, até alguém confirmar ou o embarque chegar de outro jeito.

Implementado:
- `_atualizarChegadasEmbarque` (`Embarque.gs`) devolve também `emDuvida:
  [{ item, nf, dataNf, candidatos: [{ numero, linhas }] }]`, sem marcar essas
  linhas sozinho.
- `confirmarChegadaEmbarque` (`Embarque.gs`) — novo endpoint: o master
  escolhe um candidato e confirma; confere DE NOVO, na hora, que a linha
  ainda é daquele embarque (evita marcar errado se a lista mudou entre a
  Análise carregar e o master responder).
- `listarItensParaAnalise` (`Analise.gs`) repassa `chegadasEmDuvida` na
  resposta.
- Painel novo "Chegadas a confirmar" (`App.html`, `renderChegadasDuvida`) —
  mesmo padrão visual/estrutural do painel da Associação: uma linha por
  dúvida, um `<select>` com os candidatos, botões "É este" / "Nenhum
  desses".

Testado com `teste16.js` (servidor: casamento claro continua automático;
os dois gatilhos de dúvida; confirmação: marca certo, recusa se a linha
mudou de embarque) e `teste17.js` (cliente: painel aparece só quando há
dúvida, "Nenhum desses" não chama o servidor, "É este" manda o candidato
certo escolhido no `<select>`) — e regressão completa (`teste.js`–`teste15.js`).

## Cache de itens do estoque não isolado por unidade (resolvido)

Reportado: usuário da BAHIA (unidade certa no login, conferida) vendo o
Relatório com embarques de Bahia e Ceará misturados. Investigando, auditei
todas as funções expostas ao cliente (mais de 60): todas chamam
`exigirSessao` logo no início, que redefine `_unidadeAtivaId` a cada
chamada a partir do token de quem pediu — sem vazamento por aí, cada
requisição resolve a própria unidade do zero. Achei um caso real de
vazamento entre unidades, mas em outro lugar: `listarItensEstoque`
(`Consultas.gs`, autocomplete da tela "Consultar Histórico do Item") usava
uma chave de cache FIXA (`'itensEstoque'`) por 30 minutos — se o Ceará
pedisse primeiro, a Bahia "herdava" a lista de itens do Ceará (e
vice-versa) enquanto esse cache estivesse quente.

Corrigido: a chave agora leva a unidade ativa (`'itensEstoque_' + unidade`,
mesmo padrão já usado em `verificarRevisaoRelatorio`/`_propUnidade`) — cada
unidade tem seu próprio cache, sem interferir uma na outra.

**Isso NÃO explica sozinho o relatório mostrando embarques misturados**
(o `_montarLinhasRelatorio`/`obterRelatorioCompraAtual` não usa cache) —
a suspeita mais forte pra ESSE sintoma específico é as Propriedades do
script `SPREADSHEET_ID_CEARA` e `SPREADSHEET_ID_BAHIA` apontarem pro MESMO
arquivo por engano (aí as duas "unidades" seriam, na prática, a mesma
planilha — todo mundo veria tudo misturado, sempre, não só ao trocar de
unidade). Verificar em: Extensões → Apps Script → Configurações do
projeto → Propriedades do script.

Testado com `teste18.js` (cache isolado por unidade + confirma que o
cache "de verdade" funciona pra reduzir releitura da aba dentro da MESMA
unidade) e regressão completa (`teste.js`–`teste17.js`).

## Destacar itens com saldo baixo na aba Tingimento

Pedido do usuário: achar de cara, na aba Tingimento, os itens com saldo
pendente baixo demais pra valer a pena esperar — pra excluir esses direto
(ver `removerLinhaTingimento`), sem precisar ler a coluna Total linha por
linha.

Novo campo **"Destacar total pendente ≤ (kg)"** na barra de ferramentas
(só pra quem edita — master/tingimento): item com Total (kg) igual ou
abaixo do valor digitado fica **roxo**. Mesmo padrão já usado na Análise
de Estoque ("Destacar saldo ≤ (kg)"), mas implementado sem recriar a
tabela a cada tecla digitada (`reaplicarDestaqueTingimento`, só troca a
classe CSS das linhas) — recriar destruiria o que a pessoa estivesse
digitando nos campos de observação/data limite de outras linhas na hora.
Cor nova (roxo, `.destaque-saldo-baixo`) pra não confundir com o vermelho
já usado ali pra saldo crítico de ESTOQUE (métrica diferente). Não sai na
impressão/e-mail — é só um filtro visual de trabalho.

## "Itens novos cadastrados na Associação" — Salvar dava "Código não encontrado" (resolvido)

Reportado pelo usuário: no painel de conferência de itens novos, o botão
Salvar falhava pra alguns códigos com `Error: Código "6271/1" não
encontrado na ASSOCIAÇÃO.` — mesmo o código tendo acabado de aparecer
nessa mesma tela, recém-cadastrado sozinho pelo sistema. Nunca tinha
acontecido antes.

Mesma causa-raiz de outros bugs já documentados aqui (ver "Item de
FIO_CRU_BAIXAS aparecendo como data"): o Sheets converte sozinho um código
"cru" — número/número, sem sufixo `/PET`, `COR`, `CABO`, `B`, `BT`... —
em `Date` ao gravar, a menos que a coluna esteja travada em texto puro.
Os 5 códigos do relato (`6271/1`, `4550/1`, `5279/1`, `6254/1`, `6265/1`)
são todos desse formato "cru"; a maioria dos códigos que chegam da
produção tem algum sufixo com letra, o que por acaso já os protegia do
`Date` — por isso só apareceu agora, com os primeiros códigos "crus" a
passar pelo cadastro automático.

`registrarItensNovos` (`Associacao.gs`) gravava a coluna A (e B/C/D) direto
com `setValues()`, sem `.setNumberFormat('@')` — a única gravação de código
no projeto que ainda não tinha essa proteção (as outras cinco, em
`Embarque.gs`/`Analise.gs`/`FioCru.gs`, já a usam pro mesmo formato de
código). Uma vez convertida em `Date`, a célula deixa de bater por texto
contra qualquer comparação — `detectarItensNovos` não reconhece o código
como "já cadastrado" (recadastra duplicado a cada análise nova) e
`corrigirAssociacao` não acha a linha pra corrigir o nome (o erro do
relato).

Corrigido em `Associacao.gs`:

- `registrarItensNovos` — trava as colunas A-D em texto puro
  (`.setNumberFormat('@')`) antes do `setValues()`, igual ao padrão já
  usado nos outros pontos de gravação de código.
- `detectarItensNovos` — usa `_itemDeCelula` (Consultas.gs, já usado em
  `FIO_CRU_BAIXAS`/`PENDENCIA_COMPRA`) pra reconhecer um código mesmo se a
  célula da ASSOCIAÇÃO já tiver sido corrompida em `Date` antes desta
  correção, em vez de tratá-lo como "novo" pra sempre.
- `corrigirAssociacao` — mesma reconstrução via `_itemDeCelula` pra achar
  a linha certa; se a célula do código estiver corrompida, **reescreve o
  próprio código como texto puro na hora**, além de gravar o nome — assim
  o Salvar já cura a linha, diferente do caso de `FIO_CRU_BAIXAS` (onde as
  baixas antigas continuam corrompidas na planilha, só reconstruídas na
  leitura).

Testado com `teste20.js` e regressão completa (`teste.js`–`teste18.js`).

## Bahia: itens "/1" aparecendo como "sem cadastro na ASSOCIAÇÃO" (resolvido)

Reportado pelo usuário (Bahia): na Análise de Estoque, vários itens com o
código terminando em `/1` (ex.: `6254/1`, `6271/1`, `4550/1`, `6265/1`,
`5440/1`, `5861/1`, `6281/1`, `5279/1`) apareciam como "— sem cadastro na
ASSOCIAÇÃO", mesmo o item existindo — inclusive o MESMO código sem o `/1`
(`5279`) aparecia com descrição normalmente.

Mesma causa-raiz da seção acima ("Salvar dava 'Código não encontrado'"): um
código "cru" (número/número, sem sufixo com letra — `/PET`, `COR`, `CABO`,
`B`, `BT`...) vira `Date` sozinho quando o Sheets grava a célula sem ela
estar travada em texto puro (ex.: `6254/1` → 01/01/6254). Só que daquela vez
o reparo (`.setNumberFormat('@')` em `registrarItensNovos`) tratou a causa
para CADASTROS NOVOS dali em diante, mas deixou dois furos:

1. Linhas da ASSOCIAÇÃO já gravadas em `Date` **antes** do reparo continuam
   corrompidas na planilha pra sempre — nada refazia essas células.
2. `_criarLocalizadorDescricao` (Analise.gs) — quem decide "sem cadastro na
   ASSOCIAÇÃO" — casa o código do ESTOQUE contra as colunas B-G (o[s]
   nome[s] padrão). Pra um código "cru" sem sufixo, `_transformarFio`
   devolve o PRÓPRIO código como nome (coluna B = coluna A), então a coluna
   B corrompe junto com a A. Essa função lia B-G direto (`row[c]`), sem a
   reconstrução via `_itemDeCelula` que `detectarItensNovos`/
   `corrigirAssociacao` já usavam pra coluna A — uma célula em `Date` nunca
   bate por texto com nada, então o item cai sempre no "sem cadastro",
   mesmo já cadastrado.

Corrigido:

- `Associacao.gs` — nova `repararAssociacao(token)`: reconstrói (mesmo
  critério de `repararItensPendencia`: só quando o dia é 1) e devolve a
  texto puro qualquer célula em `Date` nas colunas A-G da ASSOCIAÇÃO — não
  só a leitura, a célula na planilha mesmo, pra também curar a fórmula
  nativa (PEDIDO DE FIO, coluna E) que `_criarLocalizadorDescricao`
  reproduz. Só master; botão "Corrigir cadastro da Associação" na tela
  Análise de Estoque (`App.html`), ao lado de "Analisar estoque".
- `Analise.gs` — `_criarLocalizadorDescricao` passa a ler a coluna A e as
  colunas B-G via `_itemDeCelula`, igual ao resto do projeto — reconstrói
  na hora mesmo se a linha ainda não tiver sido reparada (ou pra outra
  unidade), em vez de depender só do botão.

### Efeito colateral: "Código não encontrado" ao salvar item "058" (resolvido)

Direto depois de rodar o "Corrigir cadastro da Associação" e "Analisar
estoque" de novo, o painel "Itens novos cadastrados na Associação" mostrou
um item cru **058 → 58** (o ramo "começa com 0" de `_transformarFio` — ver
`stripZeros`), e o **Salvar** deu `Error: Código "058" não encontrado na
ASSOCIAÇÃO.` mesmo o item tendo acabado de ser cadastrado sozinho ali do
lado.

Causa: `detectarItensNovos` compara o código da produção com o que já está
cadastrado usando só `_norm` (sem tirar zero à esquerda). Se a ASSOCIAÇÃO
já tinha uma linha pro MESMO item cadastrada sem o zero (`58`, de uma
produção anterior), o código novo `058` (COM o zero) não batia com nada
registrado — virava "item novo" e ganhava uma linha PRÓPRIA. Isso por si só
não devia impedir o Salvar (a linha nova existe, com o código certo)... mas
deixava duas linhas pro mesmo item na ASSOCIAÇÃO, o que é o preparo pro
mesmo tipo de inconsistência já visto nos casos de `Date` (duas fontes de
verdade pro mesmo código).

Corrigido em `Associacao.gs` pra tratar "058" e "58" como o MESMO código
em todo lugar que decide "já cadastrado" ou "achar a linha pra salvar" —
mesma regra que `_transformarFio` já usa pra decidir o NOME (`stripZeros`),
só que agora aplicada também na comparação de CÓDIGO:

- `_semZerosEsquerda(s)` — novo helper, mesma regra do `stripZeros` interno
  de `_transformarFio`, só que reutilizável fora daquele fechamento.
- `detectarItensNovos` — o mapa de "já cadastrados" (e o de "já visto nesta
  rodada") ganha também a chave sem zero à esquerda — evita a linha
  duplicada nascer da próxima vez.
- `corrigirAssociacao` — a busca da linha pra corrigir aceita bater tanto
  pelo código exato quanto pela forma sem zero à esquerda — o Salvar
  encontra a linha mesmo se ficou uma duplicata de uma análise anterior a
  este reparo.

Não desfaz duplicata que já exista na planilha (`Salvar` grava na PRIMEIRA
linha que bater) — se sobrar uma linha duplicada de antes deste reparo,
precisa apagar a de mais na mão.

## Relação de compra: DESCRIÇÃO saindo como data (ex.: "01/01/5440") (resolvido)

Reportado (Bahia e Ceará): na Relação de compra/Relatório/Tingimento, um
item às vezes aparecia com a DESCRIÇÃO igual a "01/01/5440" em vez de um
texto — mesmos códigos "crus" do relato anterior (`5440/1`, `5861/1`,
`6281/1`). Ao lado, itens normais (`858`, `6270`, `5279`) mostravam a
descrição de verdade.

Causa: quando a produção não tem uma descrição própria cadastrada pro
item (PEDIDO DE FIO, coluna M vazia ou só com a cor de novo — motivo
"cadastrado, sem descrição na produção" de `_criarLocalizadorDescricao`),
o valor gravado na coluna DESCRICAO de PENDENCIA_COMPRA pode ser o
PRÓPRIO código cru da cor (ex.: "5440/1"). Igual ITEM, é um código
"número/número sem sufixo com letra" — exatamente o formato que o Sheets
converte sozinho em `Date` ao gravar. `_prepararAbaCompra` só travava a
coluna ITEM (1) em texto puro (`.setNumberFormat('@')`); a DESCRICAO (2)
ficava exposta ao mesmo problema. E toda leitura dessa coluna usava
`_textoCelula` (que só formata a Date como dd/MM/aaaa) em vez de
`_itemDeCelula` (que reconstrói "ano/mês" → código original) — então
mesmo reparando a célula, a tela continuaria mostrando a data até reler
certo.

Corrigido:

- `Analise.gs`, `_prepararAbaCompra` — trava também a coluna DESCRICAO (2)
  em texto puro, mesmo critério já usado na coluna ITEM.
- `Analise.gs`, `repararItensPendencia` — repara ITEM **e** DESCRICAO (não
  só ITEM) nas linhas já gravadas; botão "Corrigir itens duplicados/data"
  (Relatório) passa a curar os dois.
- `Analise.gs` (`obterRelacaoDeCompra`), `Consultas.gs`
  (`obterListaTingimento`, `_montarLinhasRelatorio`,
  `enviarUrgenciaTingimento`), `FioCru.gs` (`obterListaFioParaTingir`) e
  `EstoqueUnidades.gs` (`compararEstoqueEntreUnidades`) — todo lugar que lia
  DESCRICAO de PENDENCIA_COMPRA passa a usar `_itemDeCelula`, reconstruindo
  o código na hora mesmo pra linha ainda não reparada.

Isso não inventa uma descrição de verdade que nunca existiu — só evita que
a AUSÊNCIA de descrição vire uma DATA sem sentido; quando a produção nunca
descreveu o item em PEDIDO DE FIO, a tela volta a mostrar o próprio código
da cor (como já mostrava antes de virar data), não um texto explicativo.

## Nova tela "Programação de Embarque" (substitui a planilha PRIORIDADES DE FIO)

Pedido do usuário: uma aba nova, só para master/Programação, que se atualiza
sozinha todo dia com as cores em saldo crítico — negativo ou abaixo de um
limite por unidade (**20 kg no Ceará, 10 kg na Bahia**) — para o responsável
preencher ali mesmo a **data que precisa do embarque** de cada cor.

Antes, essa data (`DATA_LIMITE`) vinha de uma planilha externa —
**PRIORIDADES DE FIO** —, importada nas colunas K/L de `PEDIDO DE FIO` e lida
por `_criarLocalizadorDataLimite` (`Analise.gs`). Por pedido explícito do
usuário ("desativa pedido de fio"), essa leitura foi **desligada por
completo**: a função agora lê só a aba nova `PROGRAMACAO_DATA_EMBARQUE`
(`Programacao.gs`) — não há mais fallback para K/L. Item que só tinha data em
PRIORIDADES DE FIO fica sem data até alguém preencher na tela nova (não dá
pra migrar automaticamente sem acesso à planilha externa).

Implementado:
- `CONFIG.UNIDADES[].limiteSaldoCritico` (`Config.gs`) — 20 (Ceará) / 10
  (Bahia), o limite que decide quem entra na lista.
- `Programacao.gs` (arquivo novo):
  - `listarCoresCriticas` — saldo mais recente por item (mesmo critério de
    `_lerEstoque`/`listarItensParaAnalise`), filtra pelo limite da unidade
    ativa, classifica `negativo` (saldo < 0, vermelho) vs saldo baixo (0 até
    o limite, amarelo), junta a data já salva.
  - `salvarDataEmbarqueItem` — grava/apaga a data de uma cor (upsert por
    item). Só master/Programação.
  - **Sem histórico de propósito**: toda leitura de `listarCoresCriticas`
    limpa da aba qualquer cor que não está mais em condição crítica — junto
    some a data que tinha sido preenchida. Se a mesma cor voltar a ficar
    crítica depois, reaparece na lista **em branco** (confirmado com o
    usuário: cada "crise" de saldo é um pedido novo, não é pra arrastar a
    data de uma rodada anterior).
- `_criarLocalizadorDataLimite` (`Analise.gs`) passa a ler daqui — efeito
  colateral: a Análise de Compra e o Tingimento (que já mostravam/editavam
  `DATA_LIMITE`) automaticamente passam a refletir o que for preenchido nesta
  tela nova, sem mudar nada nesses dois fluxos.
- Menu novo "Programação de Embarque" (`App.html`), para os papéis `master` e
  `programacao` — "atualiza sozinha" quer dizer que a tela relê o saldo do
  ESTOQUE ao vivo toda vez que abre (sem precisar clicar em nada, diferente
  da Análise de Compra); não há gatilho agendado.

**Ponto em aberto:** cores que hoje só tinham prazo em PRIORIDADES DE FIO
precisam ser preenchidas de novo, na tela nova, por quem conhece esses
prazos — não existe como recuperar isso automaticamente (a planilha externa
não é mais lida).

### Revisão antes de publicar: 4 riscos corrigidos

Numa segunda passada (pedida pelo usuário: "sem bugs?"), a primeira versão
tinha 4 problemas reais — nenhum de sintaxe, todos de comportamento:

1. **Falso positivo por não descontar "em viagem".** A Análise de Compra soma
   o que já está embarcado e a caminho ao saldo antes de decidir se é crítico
   ("pra não pedir compra à toa" — texto da própria tela; ver
   `listarItensParaAnalise`). A primeira versão de `listarCoresCriticas` usava
   o saldo bruto do ESTOQUE, sem esse desconto — uma cor com saldo negativo
   mas já reposta (embarque a caminho) aparecia como crítica à toa.
   **Corrigido:** soma `_emViagemPorItem()` (Embarque.gs) ao saldo antes de
   comparar com o limite, mesmo critério da Análise. Não força a reconciliação
   de chegadas (`_atualizarChegadasEmbarque`, que pede um período) antes —
   usa a SITUAÇÃO que já estiver gravada em EMBARQUES no momento; fica
   levemente desatualizado só se a Análise de Compra não rodar há muito tempo.
2. **Corrida em `salvarDataEmbarqueItem`.** Era um lê-depois-grava sem trava —
   duas gravações quase simultâneas do MESMO item novo (sem linha ainda)
   podiam criar linhas duplicadas. **Corrigido:** `_travaProgramacaoEmbarque`
   (LockService, mesmo padrão de `_travaEmbarque`, Embarque.gs) em volta de
   toda a função.
3. **Corrida na limpeza.** A limpeza de linhas obsoletas (dentro de
   `listarCoresCriticas`) reescrevia a aba inteira a partir de uma leitura já
   feita — se rodasse no instante em que outro usuário salvava a data de um
   item diferente, essa gravação se perdia. **Corrigido:** só entra na mesma
   trava (e relê antes de escrever) quando existe algo pra limpar de verdade —
   leitura comum (sem limpeza) continua sem trava, pra não serializar toda
   abertura da tela à toa.
4. **Sem filtro por tipo de fio.** Qualquer código do ESTOQUE com saldo baixo
   entrava na lista, mesmo não sendo uma cor de fio de verdade (a Análise tem
   esse filtro/rank; a tela nova não tinha). **Corrigido:** novo
   `_criarLocalizadorTipoFio()` (`Tingimento.gs`, mesmo critério de casamento
   de `_lotesTingimentoDoItem` — caso especial → padrão da BASE TINGIMENTO →
   reserva do poliéster —, mas lendo a base só uma vez em vez de uma vez por
   item) filtra fora quem não bate com nenhum tipo de fio. Diferente da
   Análise de Compra (que mantém e só rebaixa esses itens na ordenação), aqui
   eles são **excluídos** — o pedido foi por "os fios", não por "tudo que tem
   saldo baixo no estoque".

### Feedback de uso: descrição sumida, cabeçalho escondido, janela de 2 semanas

Reportado pelo usuário depois de olhar a tela de verdade: (1) a coluna
Descrição vinha vazia pra várias cores; (2) o cabeçalho do app (onde ficam as
abas/menu) sumia da tela; (3) pedido novo — a lista deve considerar sempre as
últimas 2 semanas, mantendo quem já tem data preenchida mesmo fora dessa janela.

1. **Descrição vazia — causa real.** `listarItensParaAnalise` (Análise de
   Compra) chama `registrarItensNovos` ANTES de montar a lista — cadastra
   sozinho, na ASSOCIAÇÃO, qualquer código que apareceu na produção
   (PEDIDO DE FIO) e ainda não tinha cadastro, com um nome palpite. Uma cor
   crítica cujo código é recente (nunca passou por uma rodada de Análise)
   ficava sem NENHUMA descrição aqui, porque `listarCoresCriticas` pulava
   esse passo. **Corrigido:** `registrarItensNovos`/`detectarItensNovos`
   (`Associacao.gs`) foram divididos em uma versão pública (só master, igual
   antes) e uma interna sem checagem de sessão (`_registrarItensNovosInterno`/
   `_detectarItensNovosInterno`) — `listarCoresCriticas` chama a interna,
   porque a pública travaria pro papel Programação (não é master). Também
   passou a expor `motivo` (por que não tem descrição — "sem cadastro" vs.
   "cadastrado, sem descrição na produção") e a tela mostra esse motivo em vez
   de um genérico "sem descrição", igual ao padrão já usado na Análise de
   Compra (`App.html`, linha ~988).
2. **Cabeçalho sumindo ao rolar.** `.topo` (o cabeçalho com as abas/menu,
   `Index.html`) nunca foi `sticky` — ele rola junto com a página como
   qualquer elemento normal. Isso sempre existiu em toda tela do sistema, só
   que a lista de cores críticas (sem filtro de período até aqui) provavelmente
   era grande o bastante pra exigir rolar bastante, e a tabela TEM cabeçalho
   sticky (`table.dados thead th`) — rolando, o cabeçalho da TABELA gruda no
   topo por cima de onde o cabeçalho do APP (com as abas) já tinha ido embora
   rolando, dando a impressão de "cabeçalho escondido". **Corrigido:** `.topo`
   agora é `position: sticky; top: 0` (nunca mais sai da tela rolando) e o
   cabeçalho da tabela passou a colar em `top: 60px` (logo abaixo do cabeçalho
   do app), não mais em `top: 0` — os dois ficam visíveis ao mesmo tempo.
   Abaixo de 640px de largura (`.topo` quebra em várias linhas, altura
   variável) o cabeçalho da tabela volta a ser normal (sem sticky), porque não
   dá pra calcular um `top` fixo pra ele nesse tamanho — evita sobrepor o
   cabeçalho do app por engano.
3. **Janela de 2 semanas.** `PROGRAMACAO_JANELA_DIAS = 14` (`Programacao.gs`)
   — uma cor só entra na lista se teve lançamento no ESTOQUE nesse período,
   OU já tem uma data preenchida (aí entra mesmo sem movimento recente, pra
   não sumir um item que a Programação já está acompanhando, ex.: já tingido,
   só esperando o embarque). Sai da lista (e a data se apaga) só quando o
   saldo deixar de ser crítico — a janela de dias não é, sozinha, motivo de
   limpeza.

## Reabrir a data quando um item já pendente precisa de mais compra

Reportado pelo usuário: item pedido pro dia 2 (DATA_LIMITE), não embarcou até
o dia 3, e entrou consumo novo dele nesse meio tempo — o item volta a
aparecer na Análise de Compra com necessidade de mais compra. A data exibida
continuava sendo a de dia 2 (vem de `PROGRAMACAO_DATA_EMBARQUE`, que não
muda sozinha — `_criarLocalizadorDataLimite`, Analise.gs). Se o master
prosseguisse sem trocar a data na mão, `gerarRelacaoDeCompra` batia na mesma
chave item+data da linha já pendente (`_chaveItemData`) e a SUBSTITUÍA
inteira — upsert pensado pra corrigir erro de digitação na MESMA rodada
(mesmo dia, ainda não enviada), não pra diferenciar isso de um pedido
incremental dias depois. Perdia em silêncio VOLUMES/PRONTO_EMBARQUE/
rascunhos de embarque já preenchidos na linha antiga (a gravação reescreve a
linha inteira, `RELACAO_COMPRA_HEADERS.length` colunas de uma vez), e o
SUGERIDO gravado já sai líquido do que estava em aberto (`alvo = alvoBruto -
emAberto`, Tingimento.gs) — ou seja, o incremento substituía o total antigo
em vez de somar a ele.

**Implementado** (`listarItensParaAnalise`, Analise.gs): quando um item já
tem algo em aberto (`emAberto > 0`) E ainda sobra necessidade depois de
descontar isso (`t.total > 0`), a DATA_LIMITE volta em **branco**
(`reaberto: true` na resposta) em vez de repetir a data antiga — garante uma
chave DIFERENTE da linha já pendente, então "Prosseguir com a compra" cria
um pedido à parte em vez de substituir. O reset é só transitório nessa
resposta — **não** grava nem apaga nada em `PROGRAMACAO_DATA_EMBARQUE` (evita
entrar na trava dessa aba, `_travaProgramacaoEmbarque`, só por causa da
Análise, e mantém a tela "Programação de Embarque" como uma fonte à parte).

- `App.html` — selo "novo pedido" junto ao campo de data quando `reaberto`;
  `prosseguirCompra` barra o envio (mensagem, sem chamar o servidor) se
  algum item reaberto estiver sem data nova.
- `gerarRelacaoDeCompra` (Analise.gs) recusa a gravação do mesmo jeito no
  servidor — a validação do cliente não é a única linha de defesa.
- **Limitação conhecida:** o gatilho é só "sobrou algo a comprar depois do
  desconto" — a seleção de máquinas fecha em lotes fixos (`Tingimento.gs`) e
  pode sobrar um resíduo de 1-2kg sem ter havido consumo de verdade,
  reabrindo a data à toa. Não guarda um "alvo anterior" pra comparar se o
  total realmente cresceu (mais uma coluna, mais complexidade) — fica como
  ruído aceito por ora.
- Item com mais de uma linha pendente (datas diferentes, ex. clientes
  diferentes) soma tudo em `emAbertoPorItem` — o gatilho dispara igual, mas
  não tenta adivinhar qual das linhas está vencida; só cria uma linha nova em
  branco, sem piorar o que já existia.

## Data de embarque não reabria com consumo novo — agora também Programação e "em viagem" (resolvido)

Reportado: item que já tinha data de embarque e recebe mais consumo depois de
solicitada a compra deveria voltar com a data em branco pra uma data nova —
"às vezes ocorria, às vezes não". **Substitui o gatilho da seção anterior**
(`emAberto > 0 && t.total > 0`), que era indireto e falhava assim:

- com consumo médio ≤ 250 o alvo ignora o saldo positivo (`_alvoTingimento`),
  então o pedido pendente quase sempre "cobria" o alvo e `t.total` dava 0;
- o botão ↻ da Análise (`consultarDataLimiteItem`) repunha a data antiga da
  Programação mesmo com o item reaberto — e o servidor deixava passar, caindo
  na substituição silenciosa da linha pendente;
- `_emAbertoPorItem` usava `_norm(r.ITEM)` sem `_itemDeCelula`: código que o
  Sheets converteu em data (ex. `6254/1`) dava `emAberto = 0`;
- depois do embarque confirmado a linha sai de `PENDENCIA_COMPRA`
  (`emAberto = 0`), então item **em viagem** nunca reabria.

**Implementado** — `_itensReabertos` (Analise.gs), fonte única usada pela
Análise, pelo ↻ e pela Programação de Embarque. Item é "novo" quando, juntas:

1. há pedido: dia do `GERADO_EM` da linha pendente e/ou dia da `DATA` do
   embarque ainda em viagem (vale a mais recente);
2. existe **saída** em `ESTOQUE` em dia posterior a essa referência (mesmo
   dia não conta — o ESTOQUE só tem data, sem hora);
3. nenhuma data foi salva na Programação depois dessa saída
   (`ATUALIZADO_EM` em dia ≥ o da última saída resolve);
4. saldo atual + em viagem + em aberto continua **abaixo do limite crítico**
   da unidade (`limiteSaldoCritico`). Sem este piso, todo item com pedido
   viraria "novo" no dia seguinte, já que o estoque consome todo dia.

Só lê — nada é apagado em `PROGRAMACAO_DATA_EMBARQUE`; a data antiga fica na
aba e aparece como "anterior: dd/mm/aaaa" ao lado do selo **novo pedido**.

- `_criarLocalizadorDataLimite(reabertos)` devolve `''` pra item reaberto. O
  argumento é opcional: Relatório e cancelamento de embarque seguem como antes.
- Programação (`listarCoresCriticas` → `novo`, `motivoNovo`, `dataAnterior`):
  data em branco + selo; some ao salvar uma data.
- `gerarRelacaoDeCompra`: recusa item reaberto com data **igual** à de uma
  linha pendente do item; e, ao gravar, copia a data nova do item reaberto
  pra Programação (`_gravarDataProgramacao`, melhor esforço, sob a trava da
  aba) — senão a Programação voltaria a mostrar a data da rodada anterior.
- **Limitações conhecidas:** um item pedido hoje só pode reabrir a partir de
  amanhã; item pendente cujo `GERADO_EM` esteja vazio/ilegível não reabre
  (sem referência não dá pra comparar); com o piso do item (4), consumo
  novo que o pedido ainda cobre **não** reabre — decisão consciente (opção B).

### Programação de Embarque: colunas "Em viagem" e "Solicitado"

A tela mostra, ao lado do Saldo, **Em viagem** (`_emViagemPorItem`) e
**Solicitado** (o "Já pendente" da Análise, `_emAbertoPorItem`; só o rótulo
muda, na Análise segue "Já pendente"). O **Saldo exibido é só o do estoque**
(último lançamento) — a soma nunca aparece na tela.

**Regra da lista e da cor (cálculo interno, só desta tela):**
`estoque + em viagem + solicitado`. Maior ou igual ao limite da unidade
(20 Ceará / 10 Bahia) → a cor **não entra na lista**; de 0 até o limite →
**amarelo**; negativo → **vermelho**. A ordem da lista segue o mesmo valor
(mais crítica primeiro). A Análise de Compra não mudou.

**v1.3.0 — estoque 0 em vermelho (Ceará e Bahia):** além do negativo, a cor com
**saldo do estoque 0** (sem em viagem nem solicitado) sai **vermelha**
(`negativo` na resposta fica true). Vale igual nas duas filiais, cada uma com o
seu próprio estoque — **nada é lido da outra unidade**. Ordem em blocos:
negativos → estoque 0 **com descrição** → estoque 0 **sem descrição** → restante
(amarelo), cada bloco na ordem de antes (`bloco`, em `Programacao.gs`). Quem
entra na lista não mudou (estoque 0 coberto por em viagem + solicitado acima do
limite continua fora).

Histórico (1.2.0–1.2.1): a regra foi implementada por engano como "estoque 0 nas
duas filiais" (comparando com o estoque da outra unidade); "em ambas as filiais"
no pedido original queria dizer que a mudança vale nas duas telas. Removida na
1.3.0 (`_criarLocalizadorZeradoNaOutra` não existe mais).

Histórico: antes só o "em viagem" entrava na conta (e era exibido somado ao
Saldo); o "solicitado" não entrava. Efeito colateral: a limpeza automática da
data (cor que deixou de ser crítica) usa o mesmo critério, então passa a
apagar a data também quando o **pedido solicitado** cobre o limite — a linha
pendente em `PENDENCIA_COMPRA` guarda a sua própria cópia da data, e se a cor
voltar a ficar crítica (consumo novo) ela reaparece em branco. `_emAbertoPorItem`
é lido uma vez e reaproveitado em `_itensReabertos`.

## Confirmação de Embarque: consumo de fio crú maior que o kg tingido (resolvido)

Reportado pelo usuário, com dois PDFs de confirmação em mãos: num grupo (ex.
"Fio Reflex Reciclado 2x167/48 — 748 kg tingido"), a tabela "Consumo no
estoque de fio crú" somava **1.443 kg** entre as NFs — quase o dobro do kg
tingido do grupo. O usuário lembrou que um bug parecido ("consumo no estoque
de fio crú" passando do total tingido) já tinha sido resolvido antes.

**Causa:** era o MESMO sintoma, mas uma causa DIFERENTE da corrigida da
primeira vez. `_consumoCruPorItens` (FioCru.gs) soma **todo** o histórico de
baixas gravado em `FIO_CRU_BAIXAS` pra um ID_LINHA — correto quando o pedido
embarca de uma vez só (o comentário da função já avisava: "confirmar a mesma
quantidade dá diferença zero"), mas quando o MESMO pedido embarca em
remessas parciais (o sistema já suporta isso de propósito — é pra isso que
existe `TINGIDO_BASELINE`, ver Analise.gs), a segunda confirmação **relia e
resomava** as NFs já mostradas na primeira. Não havia nenhuma coluna ligando
uma baixa a um embarque específico — sem isso, não tinha como saber "isso já
apareceu num PDF antes".

**Corrigido:**
- `FIO_CRU_BAIXAS_HEADERS` ganhou `EMBARQUE_REPORTADO` (vazia = ainda não
  apareceu em nenhum PDF; migração automática, coluna só cresce no fim).
- `_consumoCruPorItens` pula baixa já marcada — soma só o que ainda não foi
  mostrado em nenhuma confirmação.
- `_marcarBaixasReportadas` (novo, FioCru.gs) — chamada em
  `_confirmarEmbarqueManualInterno` (Embarque.gs) logo depois da baixa desta
  confirmação ser gravada — reaplica o MESMO casamento de
  `_consumoCruPorItens` (ID_LINHA quando a linha já tem baixa própria, senão
  texto do item) e marca as linhas ainda sem marca com o número do embarque.
  Escreve a coluna inteira em UM `setValues`, não uma célula por vez (evita
  uma chamada de API por NF numa confirmação com várias).
- `_desmarcarBaixasReportadas` (novo) — chamada em `cancelarEmbarque`: um
  embarque cancelado não "mostrou" o consumo de verdade, então libera essas
  baixas pra aparecer no PRÓXIMO relatório real desse pedido.
- Conferido que `gravarEmbarque` (lançamento a partir do PDF da
  transportadora) não passa perto disso — não consome crú nem gera o PDF de
  confirmação (`_registrarEmbarqueEDarBaixa` é chamada sem `lotesCru`), então
  não precisava de nenhuma mudança.

**Aceito de propósito, sem correção:** pedidos que JÁ estavam em remessa
parcial antes desta correção existir (a coluna nova nasce vazia em baixa já
gravada) vão reportar o consumo antigo mais UMA última vez, na próxima
confirmação — não dá pra reconstruir retroativamente o que já saiu num PDF
antigo. Dali em diante fica limpo. Decisão do usuário: deixar autocorrigir
sozinho, sem levantar/backfillar os casos abertos na mão.

**Fora do escopo desta correção** (reportado junto, mas o usuário pediu só
o de cima): a Mão de obra do rodapé não fecha em centavos com a soma dos
itens/grupos quando algum item tem kg fracionário (ex.: 13,8kg × R$2,72/kg =
R$37,536, arredondado por item pra R$37,54, mas o cabeçalho do grupo
arredonda direto do kg total do grupo) — item, grupo e total geral
arredondam cada um na própria conta, em vez de somar valores já arredondados.
Cosmético (o valor cobrado sai certo, vem do kg total × taxa), mas confunde
quem confere somando na tela.

## Análise de Estoque não pegava lançamento de hoje — ESTOQUE lida por espelho IMPORTRANGE atrasado (resolvido)

Reportado pelo usuário: rodando a Análise de Estoque com a data de corte de
hoje (padrão), lançamentos feitos no mesmo dia/horário não apareciam.

**Causa:** nas duas unidades, a aba `ESTOQUE` da planilha banco de dados
(`SPREADSHEET_ID_CEARA`/`SPREADSHEET_ID_BAHIA`) não é onde o lançamento é
digitado — é um espelho 100% `IMPORTRANGE` de outra planilha (a "mestre",
onde roda o `codigo.gs` antigo, menu "GESTÃO DO ESTOQUE"; confirmado nas
fórmulas cravadas nos `.xlsx` do repo e nos IDs que o usuário passou:
Ceará `1KFPHMy…beGM`, Bahia `1ulBfI5…m08w`). `SpreadsheetApp...getValues()`
lê o valor que o `IMPORTRANGE` já tinha em cache — **não força recálculo** —
e o Google só recalcula essa fórmula em segundo plano, de forma imprevisível
(principalmente se ninguém abriu a planilha-espelho no navegador). Todo
ponto que lia `_aba(CONFIG.SHEETS.ESTOQUE)` sem apontar pra planilha certa
(`_lerEstoque` em Analise.gs; `_itensEstoqueSet` e a conciliação de embarque
em Embarque.gs; `consultarHistoricoItem` e `listarItensEstoque` em
Consultas.gs; `_saldoPorItemUnidade` em EstoqueUnidades.gs) tinha o mesmo
problema.

**Correção:** `CONFIG.getSpreadsheetIdMestre(unidadeId)` (Config.gs) e
`_ssMestre(unidadeId)` (Db.gs) abrem a planilha mestre em vez do espelho,
configurável por `SPREADSHEET_ID_CEARA_MESTRE`/`SPREADSHEET_ID_BAHIA_MESTRE`
(Propriedades do script). Sem essa Propriedade definida, cai pro
comportamento antigo (lê o espelho) — migração é opcional/gradual, e
`diagnostico()` já confere acesso e cabeçalho da mestre de cada unidade.

**Risco aberto:** a conta que roda o Web App precisa ser ao menos leitora
das duas planilhas mestre — sem isso, `_ssMestre` lança erro claro (mesmo
padrão de `_ss`) em vez de silenciosamente continuar lendo o espelho
atrasado.

## Código de item que virou DATA sozinho some da Análise de Compra (resolvido, parcial)

Depois da correção acima, o usuário reportou outro caso: lançou `2509-02`
no estoque e o item não apareceu na Análise; `2509-2` (mesmo item, sem o
zero à esquerda) aparece normalmente.

**Causa:** o Google Sheets lê `2509-02` como data (ano-mês: 1º de fevereiro
de 2509), não como texto — a célula perde o código original. `_lerEstoque`
não tinha a mesma proteção que `_itensEstoqueSet` (Embarque.gs) e
`_saldoPorItemUnidade` (EstoqueUnidades.gs) já tinham contra esse tipo de
célula; ela deixava passar o valor cru (um `Date`), que `_norm()` transforma
num texto de data ilegível — o item existe na lista, só que sob um nome que
ninguém reconhece.

**Correção:** `_lerEstoque` agora reconstrói ano+mês a partir da data e
compara contra os códigos que já existem como **texto de verdade** em outra
linha da mesma planilha (`2509-2`, nesse caso) — só junta quando bate com um
código real, pra não inventar/mesclar com o item errado. Sem bater com
nada, ignora a linha (mesma postura das outras duas funções — não é
regressão, hoje ela pelo menos deixa de aparecer garbled).

**Fora do escopo desta correção:** só `_lerEstoque` (Análise de Compra)
ganhou a recuperação; `_itensEstoqueSet`/`_saldoPorItemUnidade` continuam só
ignorando célula virada em data, sem tentar recuperar. A causa raiz (Sheets
convertendo código de item em data na hora da digitação) continua existindo
— isso é redução de dano na leitura, não impede a planilha de corromper a
célula de novo.

## "Número de colunas nos dados não corresponde ao intervalo" ao confirmar embarque (resolvido)

Reportado pelo usuário: erro `Os dados têm 9, mas o intervalo tem 10` ao
clicar em Confirmar Embarque (depois de preencher peso/volumes). Bug antigo,
sem relação com as correções de ESTOQUE acima.

**Causa:** `FIO_CRU_BAIXAS_HEADERS` (FioCru.gs) tem 10 colunas — a 10ª,
`EMBARQUE_REPORTADO`, foi adicionada depois (marca em qual embarque aquela
baixa já apareceu no relatório de consumo). As 3 gravações que criam uma
linha NOVA de baixa (`_baixarFioCru`, o ramo de crédito de
`_ajustarBaixaFioCru`, e `_estornarCruEmbarque` no cancelamento) nunca
foram atualizadas — continuavam montando array de 9 elementos. Só estourava
quando a confirmação realmente precisava gravar uma baixa nova (nem toda
confirmação precisa — por isso não aparecia sempre).

**Correção:** as 3 gravações passaram a incluir o 10º elemento (`''` —
mesmo valor inicial de sempre; quem preenche depois é
`_marcarBaixasReportadas`).

**Verificado:** a gravação do embarque em si (aba EMBARQUES) e a baixa de
PENDENCIA_COMPRA só acontecem DEPOIS do ajuste de fio crú, no fluxo de
confirmação — então a tentativa que deu erro não chegou a gravar nada
inconsistente (nenhum número de embarque foi consumido). Ainda vale
conferir o histórico de embarques antes de tentar de novo.

## Risco conhecido (não corrigido): Relatório pode etiquetar "em viagem" com o pedido errado

Achado revisando o código (não reportado pelo usuário), depois da bateria de
correções de ESTOQUE/embarque acima — registrado a pedido, sem implementar.

`_montarLinhasRelatorio`/`_embarquesEmViagemPorItem` (Consultas.gs/Embarque.gs
— o que monta a tela Relatório) casam a linha "embarcado/em viagem" com a
linha pendente de origem **só pelo texto do item** (`_norm`), sem usar
`ID_LINHA`. É a mesma ambiguidade já corrigida em `_tingidoPorItem`/
`_ajustarBaixaFioCru` (fio crú) e documentada como real neste projeto: o
mesmo código de cor pode estar em 2+ pedidos abertos simultâneos, de
clientes diferentes.

**Efeito, se acontecer:** com o mesmo código em 2+ pedidos abertos E um
embarque a caminho desse código, o Relatório pode mostrar o
cliente/data-limite do pedido ERRADO na linha "embarcado" — não afeta
quantidade/saldo (isso vem da própria aba EMBARQUES), só a etiqueta de qual
pedido é aquele.

**Por que não é um fix simples:** a aba `EMBARQUES` não guarda `ID_LINHA`
hoje (só o texto do item) — corrigir direito precisa acrescentar essa coluna
e propagar pelas gravações (`_registrarEmbarqueEDarBaixa` já recebe
`it.idLinha` de `confirmarEmbarqueManual`, só não persiste).

## Consumo de fio crú do PDF somando pedido antigo já fechado (resolvido)

Reportado pelo usuário com o PDF em mãos: "Fio Pol. 2x 167/48" (544 kg
tingido) mostrava 644,5 kg de consumo de fio crú — quase 100 kg a mais —
e uma NF de julho ("366574", saldo 0, "Finalizando") reaparecendo no
relatório de um embarque de setembro. Confirmado com o CSV real de
`FIO_CRU_BAIXAS`: as linhas do item `4374` (30,5 kg, 26/08) e `5233`
(300 kg, 31/07) — **ambas sem ID_LINHA** — só ganharam
`EMBARQUE_REPORTADO` (o número do embarque de hoje) nesta confirmação de
25/09, junto com as baixas genuinamente novas.

**Causa:** `_ajustarBaixaFioCru`, `_consumoCruPorItens`,
`_marcarBaixasReportadas` e `_tingidoDaLinha` (todos em FioCru.gs) só
confiavam no ID_LINHA de um pedido **se já existisse alguma baixa gravada
com esse ID_LINHA especificamente**. Pedido novo = ID_LINHA novo = nunca
tem baixa própria ainda → as quatro funções caíam no fallback por TEXTO do
item, que soma/casa com QUALQUER baixa antiga daquele código sem ID_LINHA —
inclusive de um pedido de cliente diferente, fechado meses atrás (muitas
baixas ficaram sem ID_LINHA porque `_migrarIdLinhaFioCruBaixas` só resolve
quando havia exatamente 1 pedido aberto na hora da migração — ver
Migracao.gs). Efeito duplo: o pedido novo podia não gerar baixa própria
nenhuma (o sistema achava que "já estava coberto" pelo valor antigo — sem
registrar o consumo real de hoje), e o valor antigo ressurgia no relatório
de hoje como se fosse consumo novo. Sistêmico: qualquer código já reordenado
que teve baixa sem ID_LINHA algum dia corre o mesmo risco — não é só do
item que foi reportado.

**Correção:** nas quatro funções, ter ID_LINHA agora é suficiente pra usar
o balde por ID_LINHA (0 de histórico se for um pedido novo) — nunca mais
cai no texto quando o pedido TEM ID_LINHA, mesmo sendo a primeira baixa
dele. Fallback por texto só quando não há ID_LINHA nenhum (baixa antiga
que a migração não resolveu).

**Aceito de propósito, sem correção retroativa:** baixas antigas sem
ID_LINHA que já foram indevidamente "resgatadas" por essa falha em
confirmações passadas não são reconstruídas — não dá pra saber
retroativamente o que já saiu certo ou errado num PDF antigo (mesma
decisão já tomada na correção do `EMBARQUE_REPORTADO`, ver acima). Dali em
diante, cada baixa sem ID_LINHA só é usada por uma chamada genuinamente sem
ID_LINHA nenhum — nunca mais por um pedido novo que só coincide no código.

## Confirmar Embarque: crú × tingido (resolvido)

Reportado com o PDF do embarque 1002 (Ceará, 30/09/2026): "Fio Pol. 2x 167/48"
mostrava 795 kg tingido e 815 kg de consumo de crú. A conciliação de **todos**
os embarques desde 29/07 (EMBARQUES × FIO_CRU_BAIXAS × EMBARQUE_ESTORNO ×
PENDENCIA_COMPRA) achou 34 itens com crú baixado ≠ embarcado; 31 deles, **3.587,90
kg a menos** (todos de embarques depois de 06/08, quando a Quantidade Tingida foi
pausada e a baixa passou a sair na própria confirmação).

**Causas (todas reproduzidas no simulador com o código real)**
1. **Histórica (já corrigida em 25/09):** pedido novo de um código que já tinha
   baixa antiga sem ID_LINHA herdava essa baixa (`_tingidoDaLinha` por texto),
   virava "tingido retido" e pulava a baixa (ver "Consumo de fio crú do PDF
   somando pedido antigo já fechado"). Foi o grosso dos 3.587,90 kg.
2. **Ativa — `baseline + kg` andando à frente do razão.** A confirmação pedia
   ao razão o total `TINGIDO_BASELINE + kg`, mas o baseline é avançado por
   `_baixarPendenciaCompraPorEmbarque` **por texto + prazo** (qualquer pedido do
   mesmo código), enquanto a baixa é gravada no `ID_LINHA` do pedido **escolhido**.
   Sobra de um embarque caindo em outro pedido (item 5233: 200 kg no pedido de 180;
   os 20 restantes foram pro pedido seguinte), parte "do estoque" (baseline
   avança, razão não) e cancelar embarque (razão volta, baseline não) deixavam o
   baseline acima do razão e cobravam o excesso na confirmação seguinte (+20 kg).
3. **Ativa — pedido errado fechado.** Confirmar o pedido de prazo maior primeiro
   fechava o de prazo menor sem confirmação, e o baseline da linha escolhida
   ficava atrás do razão → "já tingido" fantasma → a PRÓXIMA confirmação daquele
   item não baixava nada (era o caso do 1470 HELANCA, corrigido na mão).
4. **Ativa — silêncio.** `ajuste.ok` nunca era olhado: baixa que falhava saía
   confirmada, sem consumo e sem sinal.
5. **Ativa — linha recriada sem ID.** `_restaurarPendenciaCompra` (cancelar
   embarque) recriava a linha SEM `ID_LINHA`; ao reconfirmar, caía no texto e
   herdava baixa antiga (causa 1 de novo) — sem baixa nenhuma.

**Correção (`Embarque.gs`, `App.html`)**
- `_alvoBaixaConfirmacao` (pura): alvo = `min(razão da linha, baseline) + kg`. Com
  razão ≥ baseline nada muda; com baseline à frente, baixa só o kg confirmado.
- `_planejarDescontoPendencia` (pura) + `_baixarPendenciaCompraPorEmbarque`: a
  **linha escolhida na tela recebe o desconto primeiro**; só o que passar do
  SUGERIDO dela (ou item sem `idLinha`, como no PDF importado) segue FIFO por
  prazo. `SOLICITADO_EM` também sai da linha escolhida.
- **Avisos** (`avisos` na resposta; quadro vermelho na tela, no PDF e uma frase no
  e-mail): `baixa` (a baixa de crú falhou) e `diferenca` (consumo de crú que o
  relatório mostra ≠ kg tingido do item, tolerância 0,05 kg). **Não bloqueiam**
  o embarque — o peso já foi decidido na expedição; só garantem que alguém veja.
  Um aviso por item (a falha de baixa tem precedência sobre a diferença).
- O instantâneo de estorno (`EMBARQUE_ESTORNO.DADOS_JSON`) passa a guardar, por
  item, `idLinha` e `qtdEstoque` (campos opcionais; instantâneos antigos seguem
  valendo). Com isso dá pra distinguir "saiu do estoque" de "baixa esquecida".
- Linha recriada pelo cancelamento nasce com `ID_LINHA`.
- Tela: o resultado da confirmação (e o quadro vermelho) fica na área de
  mensagens — `carregarListaConfirmarEmbarque(manterHtml)`; antes o
  recarregamento da lista apagava a faixa verde na hora.

**Dados (feitos na mão pelo usuário, sem código)** — 1470 HELANCA
(`TINGIDO_BASELINE` 17→50 e `EMBARQUE_REPORTADO`=998 na baixa de 18/09) e ajustes
de saldo por NF (⚖ em Estoque Fio Crú) somando os 3.587,90 kg: Poliester
368282 −1301,40; Alpina 178741 −605,40; 102 Lavado 364736 −270,00; Polimp 361333
−88,00; Pet Reflexx 348079 −82,90 e 363262 −1240,20. O ajuste corrige o saldo,
mas **não aparece no relatório de Consumo** (só baixas entram) — Consumo de
ago–set fica 3.587,90 kg abaixo do real.

**Como conferir um embarque suspeito:** kg/volume do item costuma ser constante
(ex.: 5709/1 = 12,45 kg/vol). Peso fora disso (747 kg em 50 volumes) é o total do
pedido lançado de novo — erro de digitação em EMBARQUES, não falta de baixa
(foi o caso de 5709/1 e 4282 no embarque 986: 180,10 kg que NÃO entraram nos
ajustes).

**Limites conhecidos (não corrigidos)**
- Fluxo antigo de "tingido retido" (Quantidade Tingida com liberação parcial):
  confirmar menos que o já tingido não credita o excedente (`existeRetido`); o
  aviso `diferenca` mostra o descompasso em vez de esconder.
- Pedidos sem `ID_LINHA` (legado) e o PDF importado continuam por texto + prazo.
- Falha de baixa não barra o embarque (decisão: o peso já saiu da expedição).
- A Bahia usa o mesmo código e pode ter o mesmo passivo histórico de 06/08–25/09
  (não conciliado — falta exportar as planilhas de lá).

**Teste**: `testarBaixaPendenciaPorLinha` (Testes.gs) — puro, não grava nada;
cobre o alvo da baixa, o desconto pela linha escolhida (sobra, pedido de prazo
maior, `idLinha` inexistente, PDF sem `idLinha`) e o quadro vermelho do PDF.

## NFs Zeradas (Fio Crú): decisões, "Encerrar" e limites conhecidos

Tela (master e almoxarifado 1) que lista as NFs de fio crú zeradas das **duas**
unidades, por tipo de fio, e deixa **encerrar** (cancelar) cada uma — ver
`listarNfsZeradasFioCru` e `encerrarNfFioCru`, em `FioCru.gs`, e o README.

**Decisões**
- **Zerada = saldo ≤ 0, negativo incluído** (decisão do usuário: "se está
  negativo é porque zerou"). O saldo é arredondado a 2 casas antes de comparar
  (`_saldoKg2`), pra resíduo de ponto flutuante não esconder uma NF zerada.
- **A lista ignora a restrição de unidades do usuário** (coluna `UNIDADES` de
  `USUARIOS`) — existe pra enxergar as duas filiais, mesmo critério de
  `compararEstoqueEntreUnidades`. **Encerrar respeita** a restrição
  (`_unidadesDoUsuarioDaSessao`): a lista traz `podeEncerrar` por unidade e, sem
  acesso, a aba não mostra os botões; o servidor confere de novo ao gravar.
- **A última NF do tipo não pode ser encerrada** (decisão do usuário: no lugar
  do botão fica "Última NF — não pode ser encerrada"; o botão volta quando
  entrar uma NF nova). "Última" = a mais recente entre as NFs ATIVAS, na ordem da
  baixa (data da NF; sem data por último; empate → linha mais abaixo), com o tipo
  casando por "contém" como na baixa (`_tipoFioBate`) — ver
  `_chavesUltimasNfsAtivas`. É o lote onde a baixa desconta quando nenhum tem
  saldo, e sem NF ativa a baixa do tipo falha. Aproximação: ignora o "início da
  baixa" (ele só tira lotes antigos, nunca o último). A regra vale no servidor.
- **Encerrar = `SITUACAO = CANCELADO`** + `EDITADO_EM`/`EDITADO_POR` (aparece em
  "Última edição" de Estoque Fio Crú). Reversível ali mesmo (↺), na unidade da NF.
- **Lote anterior ao "Início da baixa" não é listado** a menos que o saldo
  calculado dele seja ≤ 0: o sistema o trata como já consumido, mas a lista
  mostra o saldo real. Se o almoxarifado estranhar NFs antigas que "sumiram",
  é isso — a saída seria um selo "anterior ao início" (não feito).
- **Custo:** cada abertura lê ENTRADAS, BAIXAS e AJUSTES das duas planilhas
  (BAIXAS só cresce); cada Encerrar lê as três da unidade. Hoje são poucos
  segundos; se ficar lento, o caminho é um cache curto (`CacheService`).
- **Efeito colateral herdado:** ler o estoque da outra unidade passa por
  `_prepararFioCruEntradas`, que completa colunas faltantes do cabeçalho de
  `FIO_CRU_ENTRADAS` lá (o mesmo que já acontece ao abrir Estoque Fio Crú nela).
- **Ideia não implementada:** coluna "Zerada em" (data da última baixa da NF),
  pra dizer *quando* ela zerou — a coluna "Saldo" é sempre 0,00, salvo negativos.

**Como `encerrarNfFioCru` se protege de bugs de comunicação com a planilha**
- **Unidade explícita e obrigatória.** `CONFIG.getUnidadeInfo('')` cai na
  unidade PADRÃO (Ceará) sem avisar — um id vazio gravaria no Ceará. Aqui, id
  vazio é erro; id desconhecido também (`getUnidadeInfo` lança).
- **Linha conferida por tipo + NF.** Planilha reordenada, linha apagada ou
  inserida entre listar e clicar cancelaria a NF errada. Se a linha não é mais
  aquela NF, recusa e a tela recarrega. A comparação passa pelo texto da célula
  (`_textoCelula`), como na lista — NF digitada como número ou convertida em data
  pelo Sheets continua casando.
- **Trava de script + `flush()` antes de soltar** (o `flush` roda também no
  `finally`, dentro de `try/catch`, pra um erro dele não mascarar o erro real
  nem segurar a trava). A unidade ativa é restaurada no `finally`.
- **Só encerra o que ainda está zerado**: um ajuste ou estorno depois da lista
  pode ter devolvido saldo → recusa.
- **Releitura depois de gravar**: confere que a célula ficou `CANCELADO` (pega
  gravação que não persistiu — planilha protegida, cota, falha do Sheets).
- **Idempotente**: NF já cancelada (clique duplo, dois usuários) = sucesso, sem
  regravar (o rastro original fica).
- **Uma abertura da planilha só** (o `atualizarCelula` abriria três vezes).
- A resposta traz a lista atualizada só daquela unidade (a tela não refaz as
  duas leituras) e só texto/número (regra "nada de valor cru de célula").
- Na tela: um Encerrar por vez (os botões param enquanto o servidor responde —
  uma resposta antiga chegando depois devolveria à tela uma NF já encerrada), e
  erro recarrega a lista mantendo a aba escolhida.

**Achados no código existente — NÃO corrigidos aqui, mas relevantes**
1. **(RESOLVIDO — ver "Confirmar Embarque: crú × tingido".)** Confirmar Embarque
   confirmava sem baixar o crú, em silêncio, quando `_ajustarBaixaFioCru` falhava
   (tipo sem NF ativa, item sem tipo). Agora a falha vira aviso vermelho na tela e
   no PDF. A regra da "última NF" impede que *Encerrar* crie esse buraco, mas o ✕
   de Estoque Fio Crú (`definirSituacaoFioCru`) ainda cria — o aviso cobre.
2. **Estorno cai em NF cancelada.** `_estornarCruEmbarque` (cancelar embarque) e
   o ramo de crédito de `_ajustarBaixaFioCru` (corrigir tingido) devolvem o kg à
   NF de origem mesmo cancelada — o kg some do estoque ativo até desfazer o
   cancelamento (↺). O modal de Encerrar avisa. Sugestão: creditar na próxima NF
   ativa do tipo.
3. **Gravação só pelo número da linha.** `definirSituacaoFioCru` (✕/↺),
   `ajustarSaldoFioCru` e `editarLoteFioCru` confiam só no número da linha (sem
   conferir tipo + NF); os dois últimos travam, o primeiro nem trava. Mesma
   fragilidade de linha deslocada que `encerrarNfFioCru` fecha.
4. **Travas sem `flush()`.** `_baixarFioCru`, `_ajustarBaixaFioCru` e
   `ajustarSaldoFioCru` soltam a trava sem `SpreadsheetApp.flush()` antes (boa
   prática do Google, pra quem pegar a trava depois já ler o gravado).
