/**
 * Analise.gs
 * Motor da análise de estoque → relação de materiais para compra.
 *
 * ESTE ARQUIVO É O ESQUELETO. A estrutura (contrato de dados, etapas e
 * gravação do resultado) já está definida; a lógica de cada etapa será
 * preenchida conforme fecharmos as regras de negócio:
 *   - como ler o saldo de estoque na data de corte;
 *   - o cálculo do consumo dos últimos 3 meses;
 *   - a proporção pela tabela de tingimento;
 *   - o desconto de pedidos já em aberto (para não duplicar).
 *
 * Fluxo pretendido (conforme descrito pelo cliente):
 *   1. Master informa o período de análise (data inicial e data final).
 *   2. Sistema lê os saldos de estoque no fim do período e identifica itens baixos.
 *   3. Para cada item baixo, calcula o consumo dentro do período informado.
 *   4. Consulta a tabela de tingimento e define quanto pedir, proporcional às
 *      quantidades de tingimento disponíveis.
 *   5. Desconta o que já existe em pedido aberto (pede só a diferença).
 *   6. Anexa a DESCRIÇÃO/REFERÊNCIA de cada item (o texto que identifica o
 *      produto para o usuário — hoje visível na aba PEDIDO DE FIO, coluna E).
 *   7. Grava em RELACAO_COMPRA e devolve para a tela.
 */

/**
 * Colunas da relação de compra (contrato com a interface e o banco).
 *
 * PENDENCIA_COMPRA é um backlog vivo, não um rascunho de uma única rodada:
 * cada "Prosseguir com a compra" ACRESCENTA itens aqui (não substitui, ver
 * `_chaveItemData`), e os itens ficam parados até saírem por uma baixa de
 * verdade — embarque confirmado (`gravarEmbarque`, em Embarque.gs) ou
 * remoção manual (`removerItemPendente`, em Consultas.gs). Enviar o e-mail
 * do Pedido de Fio (`enviarRelatorioCompra`) NÃO tira nada daqui: é só uma
 * foto numerada do que está em aberto naquele momento — o número do pedido
 * serve para controle/rastreio de qual envio foi qual, não para arquivar.
 * Zerar a lista toda é uma ação explícita do master (`excluirRelacaoDeCompra`).
 */
var RELACAO_COMPRA_HEADERS = [
  'ITEM',          // código do produto/cor
  'DESCRICAO',     // referência que identifica o item para o usuário
  'CLIENTE',       // cliente vinculado (produção, coluna N)
  'TIPO_FIO',      // tipo de fio (poliéster, brilhante, reciclado/pet...)
  'SALDO',         // saldo final (último lançamento do item)
  'EM_VIAGEM',     // embarcado e ainda não chegado (aba EMBARQUES, sem "chegou")
  'ESTOQUE_ENCONTRADO', // contagem avulsa digitada na análise (fora de qualquer controle)
  'CONSUMO_MEDIO', // consumo médio mensal (saídas dos últimos 3 meses ÷ 3)
  'MAQUINAS',      // máquinas de tingimento escolhidas (ex.: "80 + 27")
  'SUGERIDO',      // total do tingimento em kg (soma das máquinas)
  'DATA_LIMITE',   // data limite de embarque (tela Programação de Embarque)
  'OBS',           // observação digitada no painel de tingimento
  'EM_ABERTO',     // já solicitado e ainda não recebido
  'A_COMPRAR',     // diferença final a pedir (SUGERIDO - EM_ABERTO)
  'STATUS',        // em PENDENCIA_COMPRA: ABERTO (aguardando envio). Em RELACAO_COMPRA: ENVIADO.
  'GERADO_EM',     // data/hora em que este pedido foi gerado
  'VOLUMES',       // nº de volumes/caixas do item (tingimento informa; almox 1 corrige)
  'EMBARQUE_QTD_RASCUNHO', // quantidade a confirmar, digitada na tela Confirmar Embarque —
                            // rascunho COMPARTILHADO: sem isso, a edição só existia no
                            // navegador de quem digitou, some ao recarregar ou some pra
                            // qualquer outro usuário (inclusive o master) olhando a mesma tela
  'EMBARQUE_OBS_RASCUNHO', // observação do item pra aquele embarque (mesmo rascunho compartilhado);
                            // 'COMPLETO' quando a caixa "completo" está marcada
  'PRONTO_EMBARQUE',       // QUANTIDADE (kg) que o Tingimento liberou pra expedição embarcar —
                            // não é mais um simples 'SIM'/vazio: o Tingimento pode ter tingido
                            // mais do que decidiu liberar agora (ex.: tingiu 200kg na semana, mas
                            // só 100kg estão prontos de verdade — o resto fica RETIDO, sem
                            // aparecer pra expedição). Enquanto vazio/zero, o item não aparece em
                            // Confirmar Embarque — ela só vê e só pode confirmar exatamente o que
                            // foi liberado (ver `liberarParaEmbarque`, em Consultas.gs, e o filtro
                            // em `carregarListaConfirmarEmbarque`, no cliente).
  'TINGIDO_BASELINE',      // quanto do histórico de tingido do item já foi EMBARCADO até aqui —
                            // avança exatamente pela quantidade confirmada em cada embarque (ver
                            // `_baixarPendenciaCompraPorEmbarque`, em Embarque.gs), nunca pelo
                            // total tingido inteiro — assim, se sobrar uma parte tingida mas ainda
                            // RETIDA (não liberada), ela continua aparecendo normalmente da
                            // próxima vez, em vez de sumir junto com o que já embarcou. O "Já
                            // tingido" mostrado pro usuário é sempre o total histórico MENOS este
                            // valor (ver `obterListaFioParaTingir`, em FioCru.gs).
  'ID_LINHA'               // identificador estável da linha (UUID), independente da posição na
                            // planilha. Gerado uma vez (`gerarRelacaoDeCompra`) e preservado em
                            // toda substituição — é o que a tela de Tingimento manda de volta pra
                            // remover/editar/marcar urgência num item, em vez da posição física
                            // (que desloca a cada exclusão e pode apontar pro item errado depois
                            // de mais de uma remoção sem recarregar a tela).
];

/**
 * ETAPA 1 — Lista os itens para o master revisar antes da compra.
 * Retorna, para cada item que teve lançamento dentro do período informado:
 *   - saldo final  = Saldo do lançamento mais recente do item;
 *   - consumo médio = soma das Saídas dos últimos 3 meses (de hoje p/ trás) ÷ 3.
 *
 * @param {string} token
 * @param {Object} params { dataInicio: 'yyyy-mm-dd', dataFim: 'yyyy-mm-dd' }
 * @return {Object} { ok, itens: [{item, descricao, saldo, consumoMedio}], mensagem }
 */
function listarItensParaAnalise(token, params) {
  var sessao = exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  params = params || {};

  var inicio = _parseDataISO(params.dataInicio);
  var fim = _parseDataISO(params.dataFim);
  if (!inicio || !fim) throw new Error('Informe as datas de início e fim.');
  if (inicio.getTime() > fim.getTime()) {
    throw new Error('A data inicial não pode ser maior que a final.');
  }
  fim.setHours(23, 59, 59, 999);

  var hoje = new Date();
  var tresMeses = new Date(hoje.getFullYear(), hoje.getMonth() - 3, hoje.getDate());

  // Mantém a ASSOCIAÇÃO em dia: cadastra automaticamente os itens novos vindos
  // da produção antes de montar a lista (para já saírem com descrição). O
  // nome gravado é um palpite (_transformarFio); a tela mostra esses itens
  // pro master conferir/corrigir (ver `novosItens` na resposta).
  var registro = registrarItensNovos(token);
  var novosCadastrados = registro.adicionados;

  // Concilia embarques: marca "CHEGOU" quando o item já foi lançado na aba
  // ESTOQUE dentro do período (evita contar a mesma mercadoria duas vezes),
  // e soma o que ainda está em viagem para cada item.
  var chegadas = _atualizarChegadasEmbarque(inicio, fim);
  var emViagemPorItem = _emViagemPorItem();
  // Itens do mesmo embarque que ficaram para trás (outros já chegaram, este não):
  // vão para a aba de pendências, para o master acompanhar.
  var pendencias = _atualizarPendenciasEmbarque();
  // O que já está pedido, aguardando envio (soma por item de todas as
  // linhas ainda pendentes) — descontado do alvo de tingimento, pra não
  // sugerir comprar de novo o que já está na fila (ver _criarCalculadoraTingimento).
  var emAbertoPorItem = _emAbertoPorItem();

  var movimentos = _lerEstoque();
  var descricaoDe = _criarLocalizadorDescricao();
  var tingimentoDe = _criarCalculadoraTingimento();
  // Itens que já têm pedido (pendente ou em viagem) e tiveram consumo novo
  // depois dele: a DATA LIMITE antiga não vale mais (ver `_itensReabertos`).
  var reabertos = _itensReabertos(
    CONFIG.getUnidadeInfo(sessao.unidade).limiteSaldoCritico,
    movimentos, emViagemPorItem, emAbertoPorItem
  );
  var dataLimiteDe = _criarLocalizadorDataLimite(reabertos);
  var dataLancadaDe = _criarLocalizadorDataLancada(reabertos);
  var porItem = {};

  movimentos.forEach(function (mov) {
    if (!mov.data) return;
    var chave = _norm(mov.item);
    if (!chave) return;
    if (!porItem[chave]) {
      porItem[chave] = { item: String(mov.item).trim(), ultimo: null, saldo: 0, obsEstoque: '', noPeriodo: false, saidas3m: 0 };
    }
    var reg = porItem[chave];

    // saldo final = saldo do lançamento mais recente do item (e a OBS desse mesmo lançamento).
    // `>=`: vários lançamentos na MESMA data/hora (gravados no mesmo segundo) —
    // vale o da linha mais abaixo, o último; com `>` ficava o primeiro (v1.7.1).
    if (!reg.ultimo || mov.data.getTime() >= reg.ultimo.getTime()) {
      reg.ultimo = mov.data;
      reg.saldo = mov.saldo;
      reg.obsEstoque = mov.obs;
    }
    // item entra na lista se teve lançamento dentro do período
    if (mov.data.getTime() >= inicio.getTime() && mov.data.getTime() <= fim.getTime()) {
      reg.noPeriodo = true;
    }
    // consumo médio: saídas dos últimos 3 meses
    if (mov.data.getTime() >= tresMeses.getTime() && mov.data.getTime() <= hoje.getTime()) {
      reg.saidas3m += mov.saida;
    }
  });

  var itens = [];
  Object.keys(porItem).forEach(function (k) {
    var r = porItem[k];
    if (!r.noPeriodo) return;
    var d = descricaoDe(r.item);
    var media = Math.ceil(r.saidas3m / 3); // consumo médio arredondado para cima
    var emViagem = emViagemPorItem[k] || 0;
    var emAberto = emAbertoPorItem[k] || 0;
    var saldoAjustado = r.saldo + emViagem; // considera o que já está a caminho, para não pedir compra à toa
    var t = tingimentoDe(r.item, saldoAjustado, media, emAberto);
    // Item com pedido pendente ou em viagem que teve consumo novo depois dele
    // e continua abaixo do limite crítico mesmo contando o que já está pedido:
    // a data antiga era da rodada anterior. Reabre em branco — sem isso,
    // "Prosseguir" com a data de sempre bate na mesma chave item+data da linha
    // já pendente (`_chaveItemData`) e a SUBSTITUI em vez de criar um pedido à
    // parte (ver `gerarRelacaoDeCompra`).
    var rea = reabertos[k] || null;
    var reaberto = !!rea;
    itens.push({
      item: r.item,
      descricao: d.descricao,
      cliente: d.cliente,
      motivo: d.motivo,
      saldo: r.saldo,
      obsEstoque: r.obsEstoque,
      emViagem: emViagem,
      emAberto: emAberto,
      estoqueEncontrado: 0,
      consumoMedio: media,
      tipoFio: t.tipoFio,
      alvo: t.alvo,
      maquinas: t.maquinas.join(' + '),
      totalTingimento: t.total,
      dataLimite: dataLimiteDe(r.item), // '' quando reaberto (ver _criarLocalizadorDataLimite)
      dataLimiteLancadaEm: dataLancadaDe(r.item), // última alteração da data na Programação ('' quando reaberto)
      reaberto: reaberto,
      reabertoMotivo: rea ? rea.motivo : '',
      dataAnterior: rea ? rea.dataAnterior : ''
    });
  });
  // Itens de fio primeiro (do saldo menor para o maior, mais críticos primeiro);
  // dentro dos fios, os já bem abastecidos (saldo > consumo médio — não
  // precisam de compra por ora) ficam agrupados no fim do grupo de fios;
  // os que não são fio (sem tipo de fio identificado) ficam por último de todos.
  itens.sort(function (a, b) {
    var ra = _rankPrioridadeCompra(a), rb = _rankPrioridadeCompra(b);
    if (ra !== rb) return ra - rb;
    return (Number(a.saldo) + Number(a.emViagem)) - (Number(b.saldo) + Number(b.emViagem));
  });

  var msg = itens.length
    ? itens.length + ' item(ns) lançado(s) no período.'
    : 'Nenhum item teve lançamento no período informado.';
  if (novosCadastrados > 0) {
    msg += ' ' + novosCadastrados + ' item(ns) novo(s) cadastrado(s) automaticamente na ASSOCIAÇÃO.';
  }
  if (chegadas.marcados > 0) {
    msg += ' ' + chegadas.marcados + ' embarque(s) confirmado(s) como chegado(s) no período (não contam mais como em viagem).';
  }
  if (pendencias.pendentes > 0) {
    msg += ' Atenção: ' + pendencias.pendentes + ' item(ns) de embarques parcialmente lançados ' +
      'ficaram em pendência (veja abaixo).';
  }
  if ((chegadas.emDuvida || []).length > 0) {
    msg += ' ' + chegadas.emDuvida.length + ' chegada(s) em dúvida — confira no painel "Chegadas a confirmar".';
  }
  return {
    ok: true, itens: itens, novosCadastrados: novosCadastrados,
    novosItens: registro.itens || [], mensagem: msg,
    pendencias: pendencias.linhas, chegadasEmDuvida: chegadas.emDuvida || []
  };
}

/**
 * Reconsulta a DATA LIMITE DE EMBARQUE de UM item, direto da aba
 * PROGRAMACAO_DATA_EMBARQUE — sem rodar a análise inteira de novo. Essa data
 * pode ser alterada por alguém na tela "Programação de Embarque" enquanto a
 * lista já analisada continua aberta aqui; o botão de atualizar (na Análise
 * de Compra) chama esta função para trazer só o valor mais recente daquele item.
 * Respeita a reabertura (`_itensReabertos`): item com consumo novo depois do
 * pedido volta em branco e `reaberto: true`, em vez de repor a data antiga.
 * @return {Object} { ok, dataLimite: 'dd/MM/aaaa' | '', reaberto, reabertoMotivo, dataAnterior }
 */
function consultarDataLimiteItem(token, item) {
  var s = exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  item = String(item == null ? '' : item).trim();
  if (!item) throw new Error('Informe o item.');
  var reabertos = _itensReabertos(CONFIG.getUnidadeInfo(s.unidade).limiteSaldoCritico);
  var rea = reabertos[_norm(item)] || null;
  var dataLimiteDe = _criarLocalizadorDataLimite(reabertos);
  var dataLancadaDe = _criarLocalizadorDataLancada(reabertos);
  return {
    ok: true, dataLimite: dataLimiteDe(item), dataLimiteLancadaEm: dataLancadaDe(item),
    reaberto: !!rea, reabertoMotivo: rea ? rea.motivo : '', dataAnterior: rea ? rea.dataAnterior : ''
  };
}

/**
 * Reconsulta, na hora, o pedido de tingimento (máquinas/total) de UM item
 * somando o "estoque encontrado" (contagem avulsa, digitada manualmente na
 * Análise de Compra para um valor que apareceu mas não está em nenhum
 * controle já implementado) ao saldo + em viagem, e descontando o que já
 * está pendente (emAberto) — sem rodar a análise inteira de novo. Recalcula
 * a necessidade de compra em tempo real.
 * @param {Object} params { item, saldo, emViagem, estoqueEncontrado, emAberto, consumoMedio }
 * @return {Object} { ok, tipoFio, maquinas, totalTingimento }
 */
function recalcularTingimentoItem(token, params) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  params = params || {};
  var item = String(params.item || '').trim();
  if (!item) throw new Error('Informe o item.');

  var saldo = Number(params.saldo) || 0;
  var emViagem = Number(params.emViagem) || 0;
  var estoqueEncontrado = Number(params.estoqueEncontrado) || 0;
  var emAberto = Number(params.emAberto) || 0;
  var media = Number(params.consumoMedio) || 0;
  var saldoAjustado = saldo + emViagem + estoqueEncontrado;

  var tingimentoDe = _criarCalculadoraTingimento();
  var t = tingimentoDe(item, saldoAjustado, media, emAberto);
  return { ok: true, tipoFio: t.tipoFio, maquinas: t.maquinas.join(' + '), totalTingimento: t.total };
}

/**
 * ETAPA 2 — Recebe os itens que o master manteve (após excluir os indesejados)
 * e grava no rascunho pendente (PENDENCIA_COMPRA) — ainda não é o histórico
 * definitivo, isso só acontece quando o e-mail é de fato enviado (ver
 * `enviarRelatorioCompra`, em Consultas.gs).
 *
 * Por item (código) + DATA LIMITE, é um UPSERT, não um "sempre acrescenta":
 * se já existe pendente o MESMO código com a MESMA data limite (de uma
 * geração anterior, ainda não enviada), a linha existente é SUBSTITUÍDA
 * pelos valores novos — corrige em vez de duplicar. Isso permite achar um
 * erro na tela de Tingimento, voltar pra Análise, ajustar e gerar de novo
 * sem empilhar pedidos repetidos do mesmo item.
 *
 * Já o MESMO código com data limite DIFERENTE é tratado como um pedido À
 * PARTE (outro cliente/prazo) — vira linha nova, sem mexer na(s) já
 * existente(s). Nesse caso a quantidade sugerida (SUGERIDO/máquinas) já
 * chega descontada do que aquele item já tem pendente sob outra data (ver
 * `_emAbertoPorItem`/`_criarCalculadoraTingimento`), pra não sugerir
 * comprar mais do que falta de verdade.
 *
 * @param {string} token
 * @param {Object} params { itens: [{item, descricao, saldo, consumoMedio}] }
 */
function gerarRelacaoDeCompra(token, params) {
  var sessao = exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  params = params || {};
  var itens = params.itens || [];
  if (!itens.length) throw new Error('Nenhum item selecionado para a compra.');

  // Item reaberto (já tinha pedido pendente, veio com data em branco — ver
  // `listarItensParaAnalise`) precisa de uma data NOVA antes de gravar: sem
  // essa trava, a data ficaria vazia na planilha e a linha cairia pro fim da
  // fila em `_ordenarPorDataLimite` — o oposto do que a reabertura pretende.
  var semData = itens.filter(function (it) { return it.reaberto && !it.dataLimite; });
  if (semData.length) {
    throw new Error(
      'Defina a nova data limite de embarque para: ' +
      semData.map(function (it) { return it.item; }).join(', ') +
      ' — já existe pedido pendente deste item.'
    );
  }

  var agora = new Date();
  var sh = _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA);

  // Linha atual (se houver) de cada [código + data limite] já pendente, pra
  // decidir substituir em vez de duplicar. Mesma data (inclusive as duas
  // vazias) = mesmo pedido; data diferente = pedido à parte. Guarda também o
  // ID_LINHA já gravado: a substituição PRECISA preservar esse ID (é o que a
  // tela de Tingimento usa pra remover/editar o item certo) — gerar um novo a
  // cada correção de compra quebraria essa identidade.
  var linhaPorChave = {};
  lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).forEach(function (r) {
    var chave = _chaveItemData(_itemDeCelula(r.ITEM), r.DATA_LIMITE);
    if (chave) linhaPorChave[chave] = { row: r.__row, id: r.ID_LINHA };
  });

  // Reaberto com a MESMA data de um pedido já pendente do item cairia na mesma
  // chave item+data e SUBSTITUIRIA a linha antiga em vez de criar um pedido à
  // parte — exatamente o que a reabertura existe para evitar.
  var dataRepetida = itens.filter(function (it) {
    return it.reaberto && it.dataLimite && linhaPorChave[_chaveItemData(it.item, it.dataLimite)];
  });
  if (dataRepetida.length) {
    throw new Error(
      'A nova data limite de embarque precisa ser diferente da do pedido pendente para: ' +
      dataRepetida.map(function (it) { return it.item; }).join(', ') + '.'
    );
  }

  // EM_ABERTO/A_COMPRAR ficam vazios por ora (uso futuro); STATUS nasce ABERTO.
  var novas = [];
  var substituidas = 0;
  itens.forEach(function (it) {
    var existente = linhaPorChave[_chaveItemData(it.item, it.dataLimite)];
    // Preserva o ID_LINHA já gravado numa substituição; gera um novo só pra
    // linha que está entrando pela primeira vez.
    var idLinha = (existente && existente.id) ? existente.id : Utilities.getUuid();
    var linha = [
      it.item || '',
      it.descricao || '',
      it.cliente || '',
      it.tipoFio || '',
      it.saldo != null ? it.saldo : '',
      it.emViagem != null ? it.emViagem : '',
      it.estoqueEncontrado ? it.estoqueEncontrado : '', // ESTOQUE_ENCONTRADO
      it.consumoMedio != null ? it.consumoMedio : '',
      it.maquinas || '',
      it.totalTingimento != null ? it.totalTingimento : '',
      it.dataLimite || '',      // DATA_LIMITE
      it.obs || '',             // OBS (pode já vir editada na análise)
      '',                       // EM_ABERTO (pedidos em aberto)
      '',                       // A_COMPRAR
      'ABERTO',                 // STATUS
      agora,                    // GERADO_EM
      '',                       // VOLUMES (o tingimento informa depois, na tela)
      '',                       // EMBARQUE_QTD_RASCUNHO (rascunho nasce vazio)
      '',                       // EMBARQUE_OBS_RASCUNHO (rascunho nasce vazio)
      '',                       // PRONTO_EMBARQUE (nasce vazio — ainda não confirmado pelo Tingimento)
      '',                       // TINGIDO_BASELINE (nasce vazio — linha nova, sem saldo residual)
      idLinha                   // ID_LINHA
    ];
    if (existente) {
      sh.getRange(existente.row, 1, 1, RELACAO_COMPRA_HEADERS.length).setValues([linha]);
      substituidas++;
    } else {
      novas.push(linha);
    }
  });
  if (novas.length) {
    sh.getRange(sh.getLastRow() + 1, 1, novas.length, RELACAO_COMPRA_HEADERS.length).setValues(novas);
  }

  // A data nova de um item reaberto também passa a valer na Programação de
  // Embarque (fonte da data limite) — senão, depois deste pedido, a tela
  // voltaria a mostrar a data da rodada anterior como se fosse a atual.
  // Melhor esforço: o pedido já está gravado, então falha aqui não desfaz nada.
  var comDataNova = itens.filter(function (it) { return it.reaberto && it.dataLimite && _parseDataBR(it.dataLimite); });
  if (comDataNova.length) {
    try {
      _prepararProgramacaoEmbarque();
      var lockProg = _travaProgramacaoEmbarque();
      try {
        comDataNova.forEach(function (it) { _gravarDataProgramacao(it.item, it.dataLimite, sessao.usuario || ''); });
      } finally {
        lockProg.releaseLock();
      }
    } catch (e) {
      Logger.log('gerarRelacaoDeCompra: não sincronizou a data com a Programação — ' + e);
    }
  }

  var partes = [];
  if (novas.length) partes.push(novas.length + ' item(ns) novo(s)');
  if (substituidas) partes.push(substituidas + ' item(ns) corrigido(s) (já estava(m) pendente(s))');
  return {
    ok: true,
    mensagem: partes.join(' e ') + ' na relação de compra pendente.'
  };
}

/**
 * Carrega o rascunho pendente (itens já selecionados, ainda não enviados).
 */
function obterRelacaoDeCompra(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  var registros = lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA);
  // Nunca devolve o registro cru: valor de célula que a serialização do
  // google.script.run não engole (erro de fórmula, data corrompida) faz a
  // resposta INTEIRA voltar nula e o painel some sem explicação. Cada coluna
  // vira texto, número ou data conforme o que ela é (ver `_textoCelula`).
  var numericas = {
    SALDO: 1, EM_VIAGEM: 1, ESTOQUE_ENCONTRADO: 1, CONSUMO_MEDIO: 1,
    SUGERIDO: 1, EM_ABERTO: 1, A_COMPRAR: 1, VOLUMES: 1, EMBARQUE_QTD_RASCUNHO: 1
  };
  var linhas = registros.map(function (r) {
    var o = { __row: r.__row };
    RELACAO_COMPRA_HEADERS.forEach(function (h) {
      if (h === 'ITEM' || h === 'DESCRICAO') o[h] = _itemDeCelula(r[h]);
      else if (h === 'DATA_LIMITE') o[h] = _soData(r[h]);
      else if (h === 'GERADO_EM') o[h] = _dataHoraCelula(r[h]);
      else if (numericas[h]) o[h] = _numeroCelula(r[h]);
      else o[h] = _textoCelula(r[h]);
    });
    return o;
  });
  return { ok: true, colunas: RELACAO_COMPRA_HEADERS, linhas: linhas };
}

/**
 * Apaga TODO o rascunho pendente (PENDENCIA_COMPRA) e começa do zero. Ação
 * explícita do master — a lista nunca se apaga sozinha ao gerar uma nova
 * compra, nem ao enviar o e-mail do Pedido de Fio (ver `enviarRelatorioCompra`).
 */
function excluirRelacaoDeCompra(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  reescreverAba(CONFIG.SHEETS.PENDENCIA_COMPRA, RELACAO_COMPRA_HEADERS, []);
  return { ok: true, mensagem: 'Relação de compra pendente excluída. Gere uma nova compra para começar do zero.' };
}

/**
 * Confere se o cabeçalho da aba (PENDENCIA_COMPRA ou RELACAO_COMPRA) já
 * existente bate com RELACAO_COMPRA_HEADERS (a estrutura pode ter ganhado
 * coluna nova desde a última vez que a aba foi criada). Se não bater e já
 * houver dados gravados, recusa (para não desalinhar linhas antigas com
 * colunas novas). Se não houver dados ainda, corrige o cabeçalho sozinho.
 */
function _prepararAbaCompra(nomeAba) {
  var sh = _aba(nomeAba, RELACAO_COMPRA_HEADERS);
  // Coluna ITEM sempre como TEXTO PURO: senão o Sheets converte códigos como
  // "5108/1" em data (01/01/5108) — o item vira lixo no relatório E a regra de
  // "mesmo item + mesma data limite = atualiza" para de casar, duplicando a
  // linha em cada geração de compra. Ver `repararItensPendencia`.
  sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@');
  // Coluna DESCRICAO também: quando a produção não tem descrição cadastrada
  // (ver `_criarLocalizadorDescricao`, motivo "cadastrado, sem descrição na
  // produção"), o valor gravado às vezes é o próprio código cru da cor (ex.:
  // "5440/1") — sem essa trava, vira a mesma armadilha da coluna ITEM: o
  // Sheets converte pra data (01/01/5440) e a descrição aparece como data no
  // Relatório/Tingimento em vez do texto. Ver `repararItensPendencia`.
  sh.getRange(1, 2, sh.getMaxRows(), 1).setNumberFormat('@');
  var largura = sh.getLastColumn();
  var atuais = largura ? sh.getRange(1, 1, 1, largura).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
  var igual = atuais.length === RELACAO_COMPRA_HEADERS.length &&
    atuais.every(function (h, i) { return h === RELACAO_COMPRA_HEADERS[i]; });
  if (igual) return sh;

  // Só FALTAM colunas no fim (o cabeçalho atual é um prefixo do novo): dá pra
  // acrescentar sem desalinhar nada — as linhas antigas ficam com a coluna nova
  // vazia. É o caso de ganhar um campo novo (ex.: VOLUMES), e é seguro mesmo
  // com dados gravados; só um cabeçalho REALMENTE diferente é que é recusado.
  var soFaltamNoFim = atuais.length < RELACAO_COMPRA_HEADERS.length &&
    atuais.every(function (h, i) { return h === RELACAO_COMPRA_HEADERS[i]; });
  if (soFaltamNoFim) {
    var novas = RELACAO_COMPRA_HEADERS.slice(atuais.length);
    sh.getRange(1, atuais.length + 1, 1, novas.length).setValues([novas])
      .setFontWeight('bold').setBackground('#0F5FA0').setFontColor('#FFFFFF');
    return sh;
  }

  if (sh.getLastRow() > 1) {
    throw new Error(
      'A estrutura da aba ' + nomeAba + ' mudou (ganhou coluna nova) e já existem dados no formato ' +
      'antigo. Para não misturar dados incompatíveis, ' +
      (nomeAba === CONFIG.SHEETS.PENDENCIA_COMPRA
        ? 'exclua o relatório pendente ("Excluir relatório e começar do zero", na Análise de Compra) '
        : 'corrija o cabeçalho dessa aba manualmente ') +
      'antes de continuar.'
    );
  }
  // Ainda sem dados: pode corrigir o cabeçalho com segurança.
  sh.getRange(1, 1, 1, RELACAO_COMPRA_HEADERS.length).setValues([RELACAO_COMPRA_HEADERS])
    .setFontWeight('bold').setBackground('#0F5FA0').setFontColor('#FFFFFF');
  if (largura > RELACAO_COMPRA_HEADERS.length) {
    sh.getRange(1, RELACAO_COMPRA_HEADERS.length + 1, 1, largura - RELACAO_COMPRA_HEADERS.length).clearContent();
  }
  return sh;
}

/**
 * Repara a lista pendente (PENDENCIA_COMPRA) de duas coisas causadas pelo
 * mesmo problema — código convertido em data pelo Sheets (ex.: "5108/1"
 * virou 01/01/5108), tanto na coluna ITEM quanto na DESCRICAO (que às vezes
 * é o próprio código cru da cor, quando a produção não tem descrição
 * cadastrada — ver `_prepararAbaCompra`):
 *   1. devolve item e descrição pra forma de texto ("ano/mês" → "5108/1");
 *   2. unifica linhas DUPLICADAS do mesmo item + mesma data limite, que só
 *      existem porque o upsert não conseguia casar item-data com item-texto
 *      (ver `gerarRelacaoDeCompra`) — fica a linha mais recente do grupo.
 *
 * Só master, e roda na unidade ATIVA (troque de unidade pra reparar a outra).
 * @return {Object} { ok, corrigidos, naoRecuperados, duplicadosRemovidos, restantes }
 */
function repararItensPendencia(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA);
  var regs = lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA);
  if (!regs.length) return { ok: true, corrigidos: 0, naoRecuperados: 0, duplicadosRemovidos: 0, restantes: 0 };

  var corrigidos = 0, naoRecuperados = 0;
  regs.forEach(function (r) {
    ['ITEM', 'DESCRICAO'].forEach(function (campo) {
      if (!(r[campo] instanceof Date)) return;
      var d = r[campo];
      // "5108/1" foi lido como 1º de janeiro do ano 5108 → volta a "5108/1".
      // Só reconstrói quando o dia é 1; fora desse padrão não há como inferir.
      if (d.getDate() === 1) {
        r[campo] = d.getFullYear() + '/' + (d.getMonth() + 1);
        corrigidos++;
      } else {
        naoRecuperados++;
      }
    });
  });

  // Unifica duplicados por [item + data limite] — mantém a ÚLTIMA linha (a mais
  // recente), que é a que o upsert teria deixado se tivesse funcionado.
  var ultimaPorChave = {};
  regs.forEach(function (r) {
    var chave = _chaveItemData(_itemDeCelula(r.ITEM), r.DATA_LIMITE);
    if (chave) ultimaPorChave[chave] = r.__row;
  });
  var finais = regs.filter(function (r) {
    var chave = _chaveItemData(_itemDeCelula(r.ITEM), r.DATA_LIMITE);
    return !chave || ultimaPorChave[chave] === r.__row;
  });
  var duplicadosRemovidos = regs.length - finais.length;

  if (corrigidos || duplicadosRemovidos) {
    reescreverAba(CONFIG.SHEETS.PENDENCIA_COMPRA, RELACAO_COMPRA_HEADERS,
      finais.map(function (r) {
        return RELACAO_COMPRA_HEADERS.map(function (h) { return r[h] == null ? '' : r[h]; });
      }));
  }
  return {
    ok: true, corrigidos: corrigidos, naoRecuperados: naoRecuperados,
    duplicadosRemovidos: duplicadosRemovidos, restantes: finais.length
  };
}

/* ------------------------------ auxiliares ----------------------------- */

/**
 * Prioridade de compra de um item, para ordenar a lista da Análise:
 *   0 = fio que precisa de atenção (saldo ≤ consumo médio)
 *   1 = fio já bem abastecido (saldo > consumo médio) — agrupado no fim dos fios
 *   2 = não é fio (sem tipo de fio identificado) — sempre por último
 * "saldo" aqui já inclui o que está em viagem, o estoque encontrado e o que
 * já está pedido aguardando envio (mesmo critério usado no realce da tela —
 * ver `reaplicarDestaque`).
 */
function _rankPrioridadeCompra(it) {
  if (!it.tipoFio) return 2;
  var saldoEfetivo = Number(it.saldo) + Number(it.emViagem || 0) +
    Number(it.estoqueEncontrado || 0) + Number(it.emAberto || 0);
  return saldoEfetivo > Number(it.consumoMedio) ? 1 : 0;
}

/**
 * Soma, por item (código normalizado), o SUGERIDO de todas as linhas ainda
 * pendentes em PENDENCIA_COMPRA — quanto desse item já está pedido,
 * aguardando envio. Usado pra não sugerir comprar de novo o que já está
 * na fila (ver `_criarCalculadoraTingimento`).
 */
function _emAbertoPorItem() {
  var mapa = {};
  lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).forEach(function (r) {
    var k = _norm(_itemDeCelula(r.ITEM)); // mesma chave de gerarRelacaoDeCompra: código virado em data pelo Sheets também casa
    if (!k) return;
    mapa[k] = (mapa[k] || 0) + (parseFloat(r.SUGERIDO) || 0);
  });
  return mapa;
}

/** Início do dia (00:00) de uma data, em ms — compara por DIA, ignorando a hora. */
function _tsDia(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Itens "reabertos": já têm pedido (pendente em PENDENCIA_COMPRA e/ou em viagem
 * em EMBARQUES) e tiveram CONSUMO NOVO depois dele — a DATA LIMITE de embarque
 * que estava informada era da rodada anterior e precisa de uma data nova.
 *
 * Um item é reaberto quando, juntas:
 *   1. há referência de pedido: o dia do GERADO_EM da linha pendente e/ou o dia
 *      do embarque (DATA) ainda em viagem — vale a mais recente;
 *   2. existe SAÍDA em ESTOQUE em dia POSTERIOR a essa referência (mesmo dia
 *      não conta: a hora do lançamento não existe, seria ambíguo);
 *   3. nenhuma data foi (re)salva na Programação de Embarque depois dessa
 *      última saída (ATUALIZADO_EM em dia >= o da saída resolve a reabertura);
 *   4. mesmo contando o que já está pedido, o item continua abaixo do limite
 *      crítico da unidade: saldo atual + em viagem + em aberto < `limite`
 *      (sem isso, todo item com pedido viraria "novo" no dia seguinte, porque
 *      o estoque consome todo dia — ruído, não necessidade nova).
 *
 * Só LÊ — nada é gravado nem apagado em PROGRAMACAO_DATA_EMBARQUE: a data
 * antiga continua na aba, só deixa de ser exibida até alguém informar a nova.
 *
 * Os parâmetros opcionais evitam reler abas que o chamador já leu.
 * @param {number} limite  CONFIG.getUnidadeInfo(...).limiteSaldoCritico
 * @return {Object} chave normalizada → { motivo, dataAnterior: 'dd/MM/aaaa' | '' }
 */
function _itensReabertos(limite, movimentos, emViagem, emAberto, datasProg) {
  movimentos = movimentos || _lerEstoque();
  emViagem = emViagem || _emViagemPorItem();
  emAberto = emAberto || _emAbertoPorItem();
  datasProg = datasProg || _lerDatasProgramacao();
  limite = Number(limite) || 0;

  // 1) referência do pedido por item
  var refPorItem = {};
  function marcar(k, ts, tipo) {
    if (!k) return;
    var r = refPorItem[k] || (refPorItem[k] = { ts: 0, pendente: false, viagem: false });
    if (ts > r.ts) r.ts = ts;
    r[tipo] = true;
  }
  lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).forEach(function (r) {
    var g = _parseData(r.GERADO_EM);
    if (g) marcar(_norm(_itemDeCelula(r.ITEM)), _tsDia(g), 'pendente');
  });
  var viagens = _embarquesEmViagemPorItem();
  Object.keys(viagens).forEach(function (k) {
    (viagens[k] || []).forEach(function (rem) {
      if (rem.data) marcar(k, _tsDia(rem.data), 'viagem');
    });
  });

  // 2) última saída e saldo atual — só dos itens que têm pedido
  var ultSaida = {};
  var saldoAtual = {};
  movimentos.forEach(function (mov) {
    if (!mov.data) return;
    var k = _norm(mov.item);
    if (!k || !refPorItem[k]) return;
    if (!saldoAtual[k] || mov.data.getTime() >= saldoAtual[k].t) { // empate: vale o último (ver listarItensParaAnalise)
      saldoAtual[k] = { t: mov.data.getTime(), saldo: mov.saldo };
    }
    if (mov.saida > 0) {
      var d = _tsDia(mov.data);
      if (!ultSaida[k] || d > ultSaida[k]) ultSaida[k] = d;
    }
  });

  var out = {};
  Object.keys(refPorItem).forEach(function (k) {
    var ref = refPorItem[k];
    var saida = ultSaida[k];
    if (!saida || saida <= ref.ts) return;                       // (2) sem consumo novo
    var prog = datasProg[k];
    if (prog) {
      var salvoEm = _parseData(prog.atualizadoEm);
      if (salvoEm && _tsDia(salvoEm) >= saida) return;           // (3) data nova já informada
    }
    var efetivo = (saldoAtual[k] ? saldoAtual[k].saldo : 0) + (emViagem[k] || 0) + (emAberto[k] || 0);
    if (efetivo >= limite) return;                               // (4) o pedido já cobre
    out[k] = {
      motivo: ref.pendente && ref.viagem ? 'pedido pendente e em viagem'
        : ref.viagem ? 'em viagem' : 'pedido pendente',
      dataAnterior: prog ? prog.dataNecessaria : ''
    };
  });
  return out;
}

/**
 * Chave de correspondência [código + data limite] usada pra decidir, ao
 * gerar a compra, se um item é o MESMO pedido (substitui) ou um pedido À
 * PARTE (linha nova) — ver `gerarRelacaoDeCompra`. As duas datas vazias
 * também contam como "iguais" (mesmo pedido sem data definida ainda).
 */
function _chaveItemData(item, dataLimite) {
  var i = _norm(item);
  if (!i) return '';
  return i + '|' + _norm(dataLimite);
}

/**
 * Lê a aba ESTOQUE e devolve uma lista de movimentos
 * { item, data, entrada, saida, saldo, obs }. As colunas são localizadas
 * pelo nome do cabeçalho (sem depender de acentos, maiúsculas ou posição).
 */
function _lerEstoque() {
  var sh = _aba(CONFIG.SHEETS.ESTOQUE, null, _ssMestre());
  if (!sh) throw new Error('Aba "ESTOQUE" não encontrada na planilha mestre.');
  var last = sh.getLastRow();
  if (last < 2) return [];

  var valores = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  var header = valores.shift().map(_norm);
  // Aceita tanto o cabeçalho do Ceará (Item/Data/Saldo/Obs) quanto o da Bahia
  // (Descrição/Data Lançamento/Saldo de Estoque/Observações) — mesma aba,
  // duas convenções de nome herdadas de scripts diferentes.
  var iItem = _colPorNomes(header, ['item', 'descricao']);
  var iData = _colPorNomes(header, ['data', 'data lancamento']);
  var iEntrada = _colPorNomes(header, ['entrada']);
  var iSaida = _colPorNomes(header, ['saida']);   // "Saída" → "saida"
  var iSaldo = _colPorNomes(header, ['saldo', 'saldo de estoque']);
  var iObs = _colPorNomes(header, ['obs', 'observacoes']);
  if (iItem < 0 || iData < 0 || iSaldo < 0) {
    throw new Error('A aba ESTOQUE precisa ter as colunas Item, Data e Saldo no cabeçalho.');
  }

  // Código digitado tipo "2509-02" às vezes vira DATA sozinho (o Sheets lê
  // como ano-mês: 2509/02 → 1º de fevereiro de 2509) e a célula perde o
  // texto original. Não dá pra recuperar o separador/zero à esquerda a
  // partir da data (ela só guarda os 3 números) — em vez de chutar,
  // comparamos o ano+mês reconstruído contra os códigos que já existem como
  // TEXTO de verdade em outra linha da mesma planilha: só junta quando bate
  // com um código real; senão ignora a linha (mesma postura de
  // `_itensEstoqueSet`, em Embarque.gs).
  var codigosValidos = {};
  valores.forEach(function (r) {
    var v = r[iItem];
    if (v instanceof Date) return;
    var s = (v == null ? '' : String(v).trim());
    if (s) codigosValidos[_norm(s)] = s;
  });

  var out = [];
  valores.forEach(function (r) {
    var item = r[iItem];
    if (item instanceof Date) {
      item = _recuperarCodigoDeData(item, codigosValidos);
      if (!item) return; // não bateu com nenhum código conhecido — ignora, como hoje
    }
    if (item === '' || item == null || String(item).trim() === '') return;
    out.push({
      item: item,
      data: _parseData(r[iData]),
      entrada: iEntrada >= 0 ? (parseFloat(r[iEntrada]) || 0) : 0,
      saida: iSaida >= 0 ? (parseFloat(r[iSaida]) || 0) : 0,
      saldo: parseFloat(r[iSaldo]) || 0,
      obs: iObs >= 0 ? (r[iObs] == null ? '' : String(r[iObs]).trim()) : ''
    });
  });
  return out;
}

/**
 * Recupera o código de item a partir de uma célula que o Sheets converteu em
 * DATA (ex.: "2509-02" digitado → lido como 1º de fevereiro de 2509). Tenta
 * as duas grafias possíveis (ano-mês e ano/mês, sem zero à esquerda — é o
 * que sobra depois de virar número) e só devolve uma se ela já existir como
 * texto de verdade em `codigosValidos` (normalizado → texto original).
 * Devolve '' quando não reconhece nenhuma (o chamador decide ignorar a linha).
 */
function _recuperarCodigoDeData(data, codigosValidos) {
  if (isNaN(data.getTime()) || data.getDate() !== 1) return '';
  var ano = data.getFullYear();
  var mes = data.getMonth() + 1;
  var candidatos = [ano + '-' + mes, ano + '/' + mes];
  for (var i = 0; i < candidatos.length; i++) {
    var achado = codigosValidos[_norm(candidatos[i])];
    if (achado) return achado;
  }
  return '';
}

/**
 * Cria o localizador de descrição de item, reproduzindo a fórmula da coluna E
 * (REFERENCIA) de PEDIDO DE FIO:
 *   código → ASSOCIAÇÃO (procura em B..G → devolve A)
 *          → PEDIDO DE FIO (procura A em O → devolve M = descrição da produção).
 * Devolve uma função descricao(codigo) → string ('' quando não há cadastro).
 * (Validado contra a planilha real: reproduz 44/44 as descrições da coluna E.)
 *
 * Um mesmo valor normalizado pode aparecer em MAIS de uma linha/coluna da
 * ASSOCIAÇÃO (códigos crus diferentes que caem no mesmo nome padrão) — só
 * UM desses códigos crus costuma ter pedido de produção (coluna O)
 * conhecido. Por isso guarda TODOS os candidatos (coluna A) por valor
 * normalizado, em vez de só o primeiro achado, e tenta cada um até achar
 * correspondência em PEDIDO DE FIO — reproduz o mesmo critério de
 * `BUSCAR_PEDIDO_M`/`BUSCAR_PEDIDO_N` (que também varrem várias colunas e
 * testam todos os candidatos, não só o primeiro).
 */
function _criarLocalizadorDescricao() {
  // ASSOCIAÇÃO: normalizado(B..G) → lista de valores da coluna A que batem.
  var COLS_ASSOC = 6; // B,C,D,E,F,G
  var assocMaps = [];
  for (var m = 0; m < COLS_ASSOC; m++) assocMaps.push({});
  var shA = _aba(CONFIG.SHEETS.ASSOCIACAO);
  if (shA && shA.getLastRow() > 1) {
    var largura = Math.min(shA.getLastColumn(), COLS_ASSOC + 1);
    if (largura > 1) {
      var va = shA.getRange(2, 1, shA.getLastRow() - 1, largura).getValues();
      va.forEach(function (row) {
        // `_itemDeCelula` recupera código/nome mesmo se a célula virou Date
        // (Sheets convertendo sozinho um código "cru" tipo "6254/1" ao
        // gravar sem coluna travada em texto — ver `repararAssociacao`, em
        // Associacao.gs). Sem isso, uma linha já corrompida nunca bate por
        // texto com o código do ESTOQUE e o item aparece pra sempre como
        // "sem cadastro na ASSOCIAÇÃO", mesmo já estando cadastrado.
        var a = _itemDeCelula(row[0]);
        if (!a) return;
        for (var c = 1; c < largura; c++) {
          var k = _norm(_itemDeCelula(row[c]));
          if (!k) continue;
          if (!assocMaps[c - 1][k]) assocMaps[c - 1][k] = [];
          if (assocMaps[c - 1][k].indexOf(a) === -1) assocMaps[c - 1][k].push(a);
        }
      });
    }
  }
  // PEDIDO DE FIO: normalizado(O) → { descrição (M), cliente (N) }
  var oInfo = {};
  var shP = _aba(CONFIG.SHEETS.PEDIDO_FIO);
  if (shP && shP.getLastRow() > 1) {
    var vp = shP.getRange(1, 13, shP.getLastRow(), 3).getValues(); // colunas M, N, O
    vp.forEach(function (row) {
      var o = _norm(row[2]); // O
      var m2 = row[0];       // M (descrição)
      var n = row[1];        // N (cliente)
      if (o && m2 !== '' && m2 != null && !(o in oInfo)) {
        oInfo[o] = { descricao: String(m2).trim(), cliente: (n == null ? '' : String(n).trim()) };
      }
    });
  }
  return function (codigo) {
    var vl = _norm(codigo);
    if (!vl) return { descricao: '', cliente: '', motivo: '' };
    var achouAssoc = false;
    for (var i = 0; i < assocMaps.length; i++) {
      var candidatos = assocMaps[i][vl];
      if (!candidatos) continue;
      achouAssoc = true;
      for (var j = 0; j < candidatos.length; j++) {
        var cod = _norm(candidatos[j]);
        if (cod in oInfo) {
          return { descricao: oInfo[cod].descricao, cliente: oInfo[cod].cliente, motivo: '' };
        }
      }
    }
    return {
      descricao: '', cliente: '',
      motivo: achouAssoc ? 'cadastrado, sem descrição na produção' : 'sem cadastro na ASSOCIAÇÃO'
    };
  };
}

/**
 * Cria o localizador da DATA LIMITE DE EMBARQUE a partir da aba
 * PROGRAMACAO_DATA_EMBARQUE — preenchida na tela "Programação de Embarque"
 * (ver Programacao.gs) pelo master/Programação, cor a cor. Substitui a fonte
 * antiga (planilha externa PRIORIDADES DE FIO, importada nas colunas K/L de
 * PEDIDO DE FIO), que não é mais consultada.
 * Devolve uma função dataLimite(codigo) → string 'dd/MM/aaaa' ('' se não há).
 * `reabertos` (opcional, de `_itensReabertos`): itens nele devolvem '' mesmo
 * com data salva. Sem o argumento, o comportamento é o de sempre — é o caso
 * dos demais chamadores (Relatório, cancelamento de embarque).
 */
function _criarLocalizadorDataLimite(reabertos) {
  var mapa = _lerDatasProgramacao();
  return function (codigo) {
    var k = _norm(codigo);
    if (reabertos && reabertos[k]) return ''; // consumo novo depois do pedido: data antiga não vale
    var r = mapa[k];
    return r ? r.dataNecessaria : '';
  };
}

/**
 * Localizador da data/hora da ÚLTIMA ALTERAÇÃO da data limite (coluna
 * ATUALIZADO_EM de PROGRAMACAO_DATA_EMBARQUE). Devolve 'dd/MM/aaaa HH:mm' ou ''
 * (sem data salva, registro antigo sem carimbo, ou item reaberto).
 */
function _criarLocalizadorDataLancada(reabertos) {
  var mapa = _lerDatasProgramacao();
  return function (codigo) {
    var k = _norm(codigo);
    if (reabertos && reabertos[k]) return '';
    var r = mapa[k];
    return r && r.dataNecessaria ? (r.atualizadoEm || '') : '';
  };
}

/** Normaliza texto para comparação (minúsculas, sem acento, sem espaços extras). */
function _norm(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Converte um valor de célula de data em Date, ou null. Aceita dd/mm/aaaa em texto. */
function _parseData(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v === 'string') {
    var m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    if (m) {
      return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    }
    var d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Converte 'yyyy-mm-dd' (input date) em Date local, ou null. */
function _parseDataISO(s) {
  if (!s) return null;
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
}
