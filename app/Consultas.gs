/**
 * Consultas.gs
 * - obterListaTingimento: a lista que o tingimento trabalha (itens da relação
 *   de compra, só com Item, Descrição, Cliente, Máquinas e Total — sem expor
 *   o saldo/consumo do master).
 * - consultarHistoricoItem: histórico de um item, como está na aba ESTOQUE.
 */

/**
 * Converte um valor de célula em TEXTO simples pra devolver ao cliente. Valor
 * cru da planilha pode ser Date, booleano ou até um erro de fórmula (#REF!,
 * #N/A, #VALUE!) — e mandar isso direto pro `google.script.run` pode fazer a
 * resposta inteira voltar nula, derrubando a tela toda (aconteceu na planilha
 * da Bahia, com o Ceará funcionando). Toda leitura que vai pra tela passa por
 * aqui ou por `_numeroCelula`.
 */
function _textoCelula(v) {
  if (v === '' || v == null) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : _soData(v);
  return String(v);
}

/**
 * Data + hora de uma célula, pra tela (dd/MM/aaaa HH:mm). Vale para as colunas
 * de carimbo de tempo (DATA_HORA, GERADO_EM). Quando o valor não é data,
 * devolve o texto — nunca o valor cru (ver `_textoCelula`).
 */
function _dataHoraCelula(v) {
  if (v instanceof Date) {
    return isNaN(v.getTime())
      ? ''
      : Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  }
  return _textoCelula(v);
}

/** Converte um valor de célula em número; devolve '' quando não é numérico. */
function _numeroCelula(v) {
  if (v === '' || v == null) return '';
  if (v instanceof Date) return '';
  var n = Number(String(v).replace(',', '.'));
  return isNaN(n) ? '' : n;
}

/**
 * Arredonda um peso em kg pra 3 casas (grama) — use SEMPRE que um kg for
 * gravado na planilha depois de uma conta.
 *
 * Motivo: subtração de ponto flutuante deixa lixo. Um pedido de 420kg que
 * recebeu dois embarques parciais (103,6 e 315) virava
 * `420 - 103.6 - 315 = 1.3999999999999773` na coluna SUGERIDO, em vez de
 * 1,4 — o resíduo certo, mas escrito de um jeito que assusta quem abre a
 * planilha e nunca mais some sozinho (cada nova conta carrega o lixo
 * adiante).
 */
function _arredondarKg(n) {
  var v = Number(n);
  if (isNaN(v)) return 0;
  return Math.round(v * 1000) / 1000;
}

/**
 * Código do ITEM vindo de uma célula. Quando o Sheets converteu o código em
 * DATA (ex.: "5108/1" → 01/01/5108), reconstrói "ano/mês" em vez de devolver a
 * data — senão o item sai como data no relatório e deixa de casar com o mesmo
 * item gravado como texto (o que duplicava linhas). O conserto definitivo dos
 * dados é o `repararItensPendencia`; isto aqui garante que, mesmo antes dele,
 * a tela mostre e case o item certo.
 */
function _itemDeCelula(v) {
  if (v instanceof Date && !isNaN(v.getTime()) && v.getDate() === 1) {
    return v.getFullYear() + '/' + (v.getMonth() + 1);
  }
  return _textoCelula(v);
}

/** Um registro do rascunho pendente (PENDENCIA_COMPRA) está em aberto (ainda não enviado). */
function _emAberto(r) {
  var s = _norm(r.STATUS);
  return !s || s === 'aberto'; // vazio conta como aberto (compatibilidade com pedidos antigos)
}

/**
 * Ordena os registros pela DATA_LIMITE (data limite de embarque) — a mais
 * próxima primeiro, para o tingimento priorizar quem embarca antes. Itens
 * sem data ficam por último (não são urgência de prazo). Usado tanto na
 * tela quanto no relatório (PDF/e-mail), para os dois seguirem a mesma ordem.
 */
function _ordenarPorDataLimite(regs) {
  return regs.slice().sort(function (a, b) {
    var da = _parseData(a.DATA_LIMITE);
    var db = _parseData(b.DATA_LIMITE);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return da.getTime() - db.getTime();
  });
}

/** kg da linha de PENDENCIA_COMPRA que já foram embarcados (TINGIDO_BASELINE;
 * 0 quando vazio/inválido). Maior que zero = a linha é o RESÍDUO ("saldo") de
 * um embarque parcial. É por LINHA, não por item. */
function _jaEmbarcadoDaLinha(r) {
  return _arredondarKg(Math.max(0, Number(r.TINGIDO_BASELINE) || 0));
}

/** true quando o SALDO gravado no registro é negativo ou zero — usado só para
 * destacar a linha (não expõe o número em si, que continua fora desta tela). */
function _saldoCritico(r) {
  if (r.SALDO === '' || r.SALDO == null) return false;
  var n = Number(r.SALDO);
  return !isNaN(n) && n <= 0;
}

/**
 * Lista para o painel de Tingimento (a partir do rascunho pendente,
 * PENDENCIA_COMPRA — ainda NÃO enviado por e-mail). O rascunho acumula
 * pedidos ao longo do tempo — aqui só entram os itens ainda EM ABERTO (o
 * tingimento pode não dar conta de tudo de uma vez). Acessível ao master e
 * ao papel tingimento.
 *
 * Marca o que é RESÍDUO DE EMBARQUE PARCIAL, pro usuário decidir se aquele
 * resto continua na lista ou sai (✕):
 *   - `jaEmbarcado`: kg DESTA linha que já foram embarcados. Vem do
 *     TINGIDO_BASELINE, que avança exatamente pelo que cada embarque
 *     confirmou desta linha (ver `_baixarPendenciaCompraPorEmbarque`, em
 *     Embarque.gs) — então maior que zero quer dizer, com certeza, que este
 *     pedido já saiu em parte. É por LINHA, não por item: quando um embarque
 *     cobre várias pendências do mesmo código, cada uma recebe só a sua parte.
 *   - `pedidoOriginal`: o pedido antes das baixas (o que sobrou + o que saiu).
 *   - `emViagemQtd` / `embarques`: kg do item que estão A CAMINHO e ainda não
 *     chegaram. Esse é por ITEM (é o que a aba EMBARQUES sabe dizer), e existe
 *     mesmo sem embarque parcial nesta linha — ex.: uma remessa de um pedido
 *     anterior do mesmo código, ainda em viagem. Ajuda a decidir: já tem
 *     material a caminho, o resíduo talvez não valha a espera.
 *
 * Um detalhe pra não assustar: se a Análise de Compra gerar de novo o MESMO
 * item com a MESMA data limite, ela reescreve a linha inteira e o
 * TINGIDO_BASELINE volta a zero (ver `gerarCompra`, em Analise.gs) — a marca
 * de parcial some junto, porque dali em diante aquela linha é um pedido novo.
 */
function obterListaTingimento(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO, CONFIG.PAPEIS.PROGRAMACAO]);
  var regs = _ordenarPorDataLimite(lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).filter(_emAberto));
  var emViagem = _embarquesEmViagemPorItem();
  var linhas = regs.map(function (r) {
    var total = _numeroCelula(r.SUGERIDO);
    var jaEmbarcado = Math.max(0, Number(r.TINGIDO_BASELINE) || 0);
    var viagem = emViagem[_norm(_itemDeCelula(r.ITEM))] || [];
    return {
      linha: r.__row,
      id: r.ID_LINHA,
      item: _itemDeCelula(r.ITEM),
      // `_itemDeCelula`, não `_textoCelula`: quando a produção não tem
      // descrição cadastrada, o valor gravado às vezes é o próprio código
      // cru da cor (ex.: "5440/1"), que o Sheets pode converter em data
      // (ver `_prepararAbaCompra`, em Analise.gs) — sem isso, a descrição
      // aparece como "01/01/5440" em vez do código.
      descricao: _itemDeCelula(r.DESCRICAO),
      cliente: _textoCelula(r.CLIENTE),
      maquinas: _textoCelula(r.MAQUINAS),
      total: total,
      dataLimite: _soData(r.DATA_LIMITE),
      dataSolicitado: _soData(r.GERADO_EM),
      obs: _textoCelula(r.OBS),
      saldoCritico: _saldoCritico(r),
      jaEmbarcado: _arredondarKg(jaEmbarcado),
      pedidoOriginal: _arredondarKg((Number(total) || 0) + jaEmbarcado),
      emViagemQtd: _arredondarKg(viagem.reduce(function (a, v) { return a + (Number(v.quantidade) || 0); }, 0)),
      embarques: viagem.map(function (v) { return String(v.numero == null ? '' : v.numero).trim(); })
        .filter(function (n, i, a) { return n && a.indexOf(n) === i; })
    };
  });
  return { ok: true, linhas: linhas };
}

/**
 * O MESMO relatório que sai por e-mail (ver `_relatorioCompraHTML`,
 * `enviarRelatorioCompra`) — pra qualquer usuário ver direto no sistema, sem
 * precisar esperar/procurar o e-mail. Tela "Relatório", compartilhada por
 * todos os papéis (por isso sem restrição de papel aqui — qualquer sessão
 * válida serve).
 */
function obterRelatorioCompraAtual(token) {
  var s = exigirSessao(token);
  var cfgChegada = _configChegadaUnidade();
  var linhas = _montarLinhasRelatorio(cfgChegada);
  // Aproveita que as linhas já estão montadas para conferir (e registrar) se o
  // relatório mudou desde a última vez — é o que alimenta o aviso de
  // "relatório atualizado" (ver `verificarRevisaoRelatorio`). Nunca pode
  // derrubar a tela: o relatório em si é o que importa aqui.
  var revisao = null;
  try { revisao = _revisaoRelatorio(linhas); } catch (e) { revisao = null; }

  return {
    ok: true,
    numeroPedido: _numeroPedidoRelatorio(),
    dataPedido: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy'),
    // Horário de Fortaleza/Brasil sempre — fixo, não depende do fuso horário
    // configurado no projeto do Apps Script (Project Settings). Separado da
    // "Data" do pedido (que é só o dia) porque este é o instante em que a
    // TELA foi consultada, com hora e minuto.
    atualizadoEm: Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy HH:mm'),
    unidadeRotulo: CONFIG.getUnidadeInfo(s.unidade).rotulo,
    // Dias de recebimento configurados (pra tela avisar quando faltar configurar).
    chegadaDias: cfgChegada.dias,
    chegadaPrazoDias: cfgChegada.prazoDias,
    chegadaRotulos: cfgChegada.dias.map(function (n) { return DIAS_SEMANA_ROTULO[n]; }),
    revisao: revisao,
    // Observação geral e malote de cada embarque (nº → {observacao, malote}),
    // pra aparecerem no bloco do embarque e na reimpressão — ver
    // `_registrarInfoEmbarque`, em Embarque.gs. Só tem para embarques
    // confirmados depois que esse registro passou a existir.
    infoEmbarques: _infoEmbarquesPorNumero(),
    linhas: linhas
  };
}

/**
 * Monta as linhas do relatório (lista pendente + o que está a caminho). Fica
 * separado de `obterRelatorioCompraAtual` porque o controle de atualização
 * (`_revisaoRelatorio`) usa exatamente as mesmas linhas — o aviso precisa
 * enxergar o relatório do mesmo jeito que a tela.
 * `cfg` (opcional) evita reler a configuração de chegada quem já a tem.
 *
 * As duas coisas são linhas SEPARADAS, nunca a mesma:
 *   - PENDENTE: o que ainda falta embarcar (PENDENCIA_COMPRA em aberto) — é
 *     exatamente a lista que o Tingimento enxerga (ver `obterListaTingimento`)
 *     e a que sai no PDF do e-mail (ver `_relatorioCompraHTML`).
 *   - EMBARCADO: cada remessa a caminho, com os kg que saíram naquela remessa.
 *
 * Antes, a remessa a caminho era pendurada NA linha pendente (casando só pelo
 * código do item). Como a tela joga pro bloco do embarque toda linha que tenha
 * remessa (ver `_agruparLinhasRelatorio`, no App.html), o RESÍDUO de um embarque
 * parcial sumia da lista pendente: pediu 50, embarcaram 47, e os 3 kg que
 * continuavam pendentes não apareciam em lugar nenhum do Relatório — só na aba
 * Tingimento. Pior no item com MAIS DE UMA linha pendente: uma única remessa se
 * repetia em todas elas (mesmo código), tirando todas da lista pendente e
 * contando os mesmos kg várias vezes no total do bloco do embarque.
 *
 * Por isso a linha pendente não recebe mais remessa nenhuma: o que está a
 * caminho vira sempre linha própria, do jeito que já era feito com o item que
 * tinha saído inteiro da pendência.
 */
function _montarLinhasRelatorio(cfg) {
  var regs = _ordenarPorDataLimite(lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).filter(_emAberto));
  // Previsão de chegada: para o item que tem embarque A CAMINHO, calcula em que
  // dia ele deve chegar na filial, pelos dias de recebimento configurados da
  // unidade (ver `_previsaoChegada`/`obterConfigChegada`, em Embarque.gs).
  var cfgChegada = cfg || _configChegadaUnidade();
  var emViagem = _embarquesEmViagemPorItem();
  var linhas = regs.map(function (r) {
    return {
      linha: r.__row,
      dataSolicitado: _soData(r.GERADO_EM),
      item: _itemDeCelula(r.ITEM),
      // `_itemDeCelula`, não `_textoCelula`: quando a produção não tem
      // descrição cadastrada, o valor gravado às vezes é o próprio código
      // cru da cor (ex.: "5440/1"), que o Sheets pode converter em data
      // (ver `_prepararAbaCompra`, em Analise.gs) — sem isso, a descrição
      // aparece como "01/01/5440" em vez do código.
      descricao: _itemDeCelula(r.DESCRICAO),
      cliente: _textoCelula(r.CLIENTE),
      maquinas: _textoCelula(r.MAQUINAS),
      total: _numeroCelula(r.SUGERIDO),
      dataLimite: _soData(r.DATA_LIMITE),
      obs: _textoCelula(r.OBS),
      saldoCritico: _saldoCritico(r),
      volumes: _numeroCelula(r.VOLUMES),
      // Resíduo de embarque parcial: kg DESTA linha que já saíram e o pedido
      // original (o que falta + o que saiu). Mesma origem de
      // `obterListaTingimento` (TINGIDO_BASELINE). Só alimenta o selo "SALDO"
      // da tela e da folha impressa — fica FORA da assinatura da revisão
      // (`_mapaAssinaturaRelatorio`), então não dispara "Relatório atualizado".
      jaEmbarcado: _jaEmbarcadoDaLinha(r),
      pedidoOriginal: _arredondarKg((Number(_numeroCelula(r.SUGERIDO)) || 0) + _jaEmbarcadoDaLinha(r)),
      // Sempre vazio: o que está a caminho é linha à parte (ver docstring).
      remessas: [],
      emViagemQtd: 0,
      status: 'pendente'
    };
  });

  // O item embarcado SAI da lista pendente na hora do lançamento do embarque
  // (regra do sistema — ver `_baixarPendenciaCompraPorEmbarque`), mas neste
  // relatório ele deve continuar aparecendo, com a previsão, até ser marcado
  // como CHEGOU. Cada item a caminho vira uma linha própria — inclusive quando
  // ainda sobrou saldo pendente dele (embarque parcial): a linha pendente conta
  // o que FALTA, esta conta o que JÁ SAIU. (Só o Relatório muda; a análise de
  // compra e o restante seguem como antes.)
  //
  // Descrição, cliente e data limite vêm da linha pendente do mesmo item quando
  // ela existe — é o dado da própria relação de compra, melhor que o buscado no
  // cadastro. Os localizadores (que leem outras abas) só são montados quando
  // fazem falta de verdade, pra não custar leitura à toa.
  var pendentePorItem = {};
  linhas.forEach(function (l) {
    var k = _norm(l.item);
    if (k && !pendentePorItem[k]) pendentePorItem[k] = l;
  });
  var localizarDesc = null, localizarData = null;
  var descDe = function (itemTxt) {
    if (!localizarDesc) localizarDesc = _criarLocalizadorDescricao();
    return localizarDesc(itemTxt);
  };
  var dataLimiteDe = function (itemTxt) {
    if (!localizarData) localizarData = _criarLocalizadorDataLimite();
    return localizarData(itemTxt);
  };
  Object.keys(emViagem).forEach(function (k) {
    var lista = emViagem[k];
    if (!lista || !lista.length) return;
    var itemTxt = String(lista[0].item || '').trim();
    // O nome do item vem da própria aba EMBARQUES (coluna CORES).
    if (!itemTxt) return;
    var pend = pendentePorItem[k] || null;
    var descricao = pend ? pend.descricao : '';
    var cliente = pend ? pend.cliente : '';
    if (!descricao && !cliente) {
      var d = descDe(itemTxt);
      descricao = d.descricao || '';
      cliente = d.cliente || '';
    }
    var dataLimite = (pend && pend.dataLimite) || dataLimiteDe(itemTxt) || '';
    // UMA linha por remessa (linha da aba EMBARQUES), nunca somadas: o mesmo
    // item pode sair duas vezes no mesmo embarque, de pedidos diferentes, e o
    // Relatório (tela e impressão) tem de mostrar as duas — é assim que quem
    // recebe confere e dá entrada no estoque.
    lista.forEach(function (v) {
      var p = _previsaoChegada(v.data, cfgChegada.dias, cfgChegada.prazoDias);
      var quantidade = Number(v.quantidade) || 0;
      linhas.push({
        linha: 0, // não é linha de PENDENCIA_COMPRA (nada a editar aqui)
        // Data de solicitação registrada na própria aba EMBARQUES — gravada lá
        // na hora do embarque, exatamente pra não se perder aqui (ver
        // `_registrarEmbarqueEDarBaixa`, em Embarque.gs).
        dataSolicitado: v.dataSolicitado || (pend ? pend.dataSolicitado : ''),
        item: itemTxt,
        descricao: descricao,
        cliente: cliente,
        maquinas: '',
        total: quantidade,
        dataLimite: dataLimite,
        obs: '',
        saldoCritico: false,
        jaEmbarcado: 0, // linha de remessa: é o que saiu, não há "saldo" a marcar
        pedidoOriginal: '',
        volumes: Number(v.volumes) || '',
        remessas: [{
          numero: v.numero, quantidade: v.quantidade,
          // Volumes DAQUELA remessa (vêm da aba EMBARQUES): dentro do bloco de
          // um embarque, o Relatório mostra o que saiu naquele embarque, não o
          // que sobrou na pendência — ver `_linhaHtmlRelatorio`, no App.html.
          volumes: v.volumes,
          dataEmbarque: v.data ? _soData(v.data) : '',
          previsaoChegada: p ? _soData(p) : ''
        }],
        emViagemQtd: quantidade,
        status: 'embarcado'
      });
    });
  });

  // Ordem final: primeiro os itens PENDENTES (o pedido em si), e só depois os
  // JÁ EMBARCADOS — pra não misturar as duas coisas na leitura (antes disso
  // usava "tem data de solicitação" como um substituto do status; parou de
  // funcionar quando o embarcado passou a herdar essa data também — ver
  // `_registrarEmbarqueEDarBaixa`). Dentro de cada grupo, pela data limite
  // mais próxima, com quem não tem data por último (mesmo critério de
  // `_ordenarPorDataLimite`).
  linhas.sort(function (a, b) {
    var sa = a.status === 'pendente' ? 0 : 1, sb = b.status === 'pendente' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    var da = _parseData(a.dataLimite), db = _parseData(b.dataLimite);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return da.getTime() - db.getTime();
  });

  return linhas;
}

/* --------------- Aviso de atualização do relatório ---------------- */
/*
 * Objetivo: quando a lista do Relatório muda (item novo, quantidade alterada,
 * baixa/embarque, item que saiu), TODO mundo que estiver com o sistema aberto
 * recebe um aviso — sem depender de e-mail nem de alguém avisar no grupo.
 *
 * Como funciona: a cada leitura do relatório o sistema calcula uma
 * "impressão digital" do conteúdo (item + quantidade + data limite + status +
 * observação + nº do pedido). Se ela mudou em relação à última guardada, a
 * REVISÃO avança de número e fica registrado o que mudou. O navegador de cada
 * usuário pergunta de tempos em tempos qual é a revisão atual
 * (`verificarRevisaoRelatorio`); se for maior que a última que aquele usuário
 * confirmou, a tela abre a caixa de aviso com o botão OK.
 *
 * O registro fica numa aba própria da planilha da unidade (RELATORIO_REVISAO,
 * oculta) — assim cada empresa tem a sua contagem e o histórico sobrevive a
 * qualquer republicação do script.
 */

var RELATORIO_REVISAO_HEADERS = ['REV', 'ATUALIZADO_EM', 'HASH', 'RESUMO', 'SNAPSHOT'];
/** Máximo de itens citados nominalmente no aviso (o resto vira contagem). */
var RELATORIO_REVISAO_MAX_ITENS = 25;
/** Teto do instantâneo gravado na célula (limite do Sheets é ~50 mil). */
var RELATORIO_REVISAO_MAX_SNAPSHOT = 45000;

/** Aba (oculta) onde mora o controle de revisão do relatório desta unidade. */
function _abaRevisaoRelatorio() {
  var sh = _aba(CONFIG.SHEETS.RELATORIO_REVISAO);
  if (sh) return sh;
  sh = _aba(CONFIG.SHEETS.RELATORIO_REVISAO, RELATORIO_REVISAO_HEADERS);
  try { sh.hideSheet(); } catch (e) {} // é controle interno, não dado de trabalho
  return sh;
}

/**
 * "Impressão digital" do relatório: o que cada item tem de relevante para o
 * usuário. Mudou qualquer um desses campos, mudou o relatório.
 * @return {Object} { chaveNormalizada: [rotuloDoItem, assinatura] }
 */
function _mapaAssinaturaRelatorio(linhas) {
  var mapa = {};
  (linhas || []).forEach(function (l) {
    var chave = _norm(l.item);
    if (!chave) return;
    var partes = [
      l.total === '' || l.total == null ? '' : l.total,
      l.dataLimite || '',
      l.status || '',
      l.emViagemQtd || 0,
      l.volumes === '' || l.volumes == null ? '' : l.volumes,
      _norm(l.obs)
    ].join('|');
    // O mesmo item pode aparecer mais de uma vez (pendente + embarcado):
    // as duas entradas somam na mesma assinatura.
    mapa[chave] = mapa[chave] ? [l.item, mapa[chave][1] + '#' + partes] : [l.item, partes];
  });
  return mapa;
}

/** Compara dois mapas de assinatura e diz o que entrou, mudou e saiu. */
function _diffRelatorio(antes, agora) {
  var novos = [], alterados = [], saidos = [];
  Object.keys(agora).forEach(function (k) {
    if (!antes.hasOwnProperty(k)) novos.push(agora[k][0]);
    else if (antes[k][1] !== agora[k][1]) alterados.push(agora[k][0]);
  });
  Object.keys(antes).forEach(function (k) {
    if (!agora.hasOwnProperty(k)) saidos.push(antes[k][0]);
  });
  var ordenar = function (a) { return a.sort(function (x, y) { return String(x).localeCompare(String(y)); }); };
  return {
    novos: ordenar(novos), alterados: ordenar(alterados), saidos: ordenar(saidos)
  };
}

/** Corta a lista de itens do resumo, guardando quantos ficaram de fora. */
function _resumoItens(lista) {
  return {
    total: lista.length,
    itens: lista.slice(0, RELATORIO_REVISAO_MAX_ITENS)
  };
}

/**
 * Estado da revisão do relatório da unidade ativa. Se `linhas` não vier,
 * monta o relatório para conferir. Quando o conteúdo mudou desde o último
 * registro, avança a revisão e grava o que mudou.
 *
 * @return {Object} { rev, atualizadoEm, novos, alterados, saidos, pedidoMudou,
 *                    numeroPedido, totalItens, primeira }
 */
function _revisaoRelatorio(linhas) {
  if (!linhas) linhas = _montarLinhasRelatorio();
  var mapa = _mapaAssinaturaRelatorio(linhas);
  var numeroPedido = _numeroPedidoRelatorio();
  var textoAssinatura = 'P' + numeroPedido + ';' + Object.keys(mapa).sort().map(function (k) {
    return k + '=' + mapa[k][1];
  }).join(';');
  var hash = Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, textoAssinatura, Utilities.Charset.UTF_8));

  var sh = _abaRevisaoRelatorio();
  var atual = sh.getLastRow() >= 2
    ? sh.getRange(2, 1, 1, RELATORIO_REVISAO_HEADERS.length).getValues()[0]
    : null;
  var revAtual = atual ? (parseInt(atual[0], 10) || 0) : 0;
  var hashAtual = atual ? String(atual[2] || '') : '';

  if (atual && hashAtual === hash) {
    // Nada mudou: devolve o registro como está (é o caso da grande maioria
    // das consultas — nenhuma escrita na planilha).
    var resumoGravado = _lerResumoRevisao(atual[3]);
    resumoGravado.rev = revAtual;
    resumoGravado.atualizadoEm = _textoCelula(atual[1]);
    resumoGravado.numeroPedido = numeroPedido;
    resumoGravado.totalItens = linhas.length;
    return resumoGravado;
  }

  // Mudou (ou é a primeira vez): grava a revisão nova. O lock evita que dois
  // usuários consultando ao mesmo tempo gravem duas revisões pela mesma mudança.
  var lock = LockService.getScriptLock();
  var travou = false;
  try { travou = lock.tryLock(5000); } catch (e) {}
  if (!travou) {
    // Sem o lock, não grava — o próximo acesso (de qualquer usuário) registra.
    return {
      rev: revAtual, atualizadoEm: atual ? _textoCelula(atual[1]) : '',
      novos: _resumoItens([]), alterados: _resumoItens([]), saidos: _resumoItens([]),
      pedidoMudou: false, numeroPedido: numeroPedido, totalItens: linhas.length,
      primeira: !atual
    };
  }
  try {
    // Relê depois do lock: outro usuário pode ter registrado a mesma mudança.
    atual = sh.getLastRow() >= 2
      ? sh.getRange(2, 1, 1, RELATORIO_REVISAO_HEADERS.length).getValues()[0]
      : null;
    revAtual = atual ? (parseInt(atual[0], 10) || 0) : 0;
    if (atual && String(atual[2] || '') === hash) {
      var jaGravado = _lerResumoRevisao(atual[3]);
      jaGravado.rev = revAtual;
      jaGravado.atualizadoEm = _textoCelula(atual[1]);
      jaGravado.numeroPedido = numeroPedido;
      jaGravado.totalItens = linhas.length;
      return jaGravado;
    }

    var antes = {};
    var tinhaSnapshot = false;
    if (atual && atual[4]) {
      try { antes = JSON.parse(atual[4]); tinhaSnapshot = true; } catch (e) { antes = {}; }
    }
    var pedidoAnterior = atual ? _lerResumoRevisao(atual[3]).numeroPedido : null;
    var diff = tinhaSnapshot
      ? _diffRelatorio(antes, mapa)
      : { novos: [], alterados: [], saidos: [] }; // sem base de comparação: só registra
    var resumo = {
      novos: _resumoItens(diff.novos),
      alterados: _resumoItens(diff.alterados),
      saidos: _resumoItens(diff.saidos),
      pedidoMudou: !!(pedidoAnterior != null && pedidoAnterior !== numeroPedido),
      numeroPedido: numeroPedido,
      primeira: !atual
    };
    var novaRev = revAtual + 1;
    var agora = Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy HH:mm');
    var snapshot = JSON.stringify(mapa);
    if (snapshot.length > RELATORIO_REVISAO_MAX_SNAPSHOT) snapshot = ''; // grande demais: só o hash vale
    sh.getRange(2, 1, 1, RELATORIO_REVISAO_HEADERS.length)
      .setValues([[novaRev, agora, hash, JSON.stringify(resumo), snapshot]]);

    resumo.rev = novaRev;
    resumo.atualizadoEm = agora;
    resumo.totalItens = linhas.length;
    return resumo;
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/** Lê o resumo gravado (JSON) devolvendo sempre a estrutura completa. */
function _lerResumoRevisao(bruto) {
  var vazio = {
    novos: _resumoItens([]), alterados: _resumoItens([]), saidos: _resumoItens([]),
    pedidoMudou: false, numeroPedido: null, primeira: false
  };
  if (!bruto) return vazio;
  try {
    var o = JSON.parse(bruto);
    return {
      novos: o.novos || vazio.novos,
      alterados: o.alterados || vazio.alterados,
      saidos: o.saidos || vazio.saidos,
      pedidoMudou: !!o.pedidoMudou,
      numeroPedido: o.numeroPedido == null ? null : o.numeroPedido,
      primeira: !!o.primeira
    };
  } catch (e) { return vazio; }
}

/**
 * Chamada leve que a tela faz de tempos em tempos: "o relatório mudou?".
 * Devolve a revisão atual e o que mudou nela. O resultado fica em cache por
 * pouco tempo para que vários usuários perguntando junto não releiam a
 * planilha toda — o atraso máximo do aviso é o tempo desse cache.
 */
function verificarRevisaoRelatorio(token) {
  exigirSessao(token);
  var chave = 'relRevisao_' + (_unidadeAtivaId || CONFIG.UNIDADE_PADRAO);
  var cache = CacheService.getScriptCache();
  try {
    var hit = cache.get(chave);
    if (hit) return JSON.parse(hit);
  } catch (e) {}
  var r = _revisaoRelatorio(null);
  r.ok = true;
  try { cache.put(chave, JSON.stringify(r), 50); } catch (e) {}
  return r;
}

/* ----------------------- E-mail / impressão ---------------------- */

/**
 * Propriedades do script que variam por unidade (e-mails de destino, número
 * do pedido) levam o id da unidade ativa no nome — assim Ceará e Bahia não
 * compartilham a mesma lista de e-mail nem a mesma numeração de pedido,
 * mesmo rodando no mesmo projeto/implantação.
 */
function _propUnidade(base) {
  return base + '_' + (_unidadeAtivaId || CONFIG.UNIDADE_PADRAO);
}

/** Devolve os e-mails de destino salvos (string, separados por ;). */
function obterDestinatarios(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  return { ok: true, emails: _destinatariosCompra() };
}

/** Salva os e-mails de destino (separados por ; ou ,). */
function salvarDestinatarios(token, emails) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  PropertiesService.getScriptProperties()
    .setProperty(_propUnidade('EMAILS_COMPRA'), String(emails == null ? '' : emails).trim());
  return { ok: true };
}

function _destinatariosCompra() {
  return PropertiesService.getScriptProperties().getProperty(_propUnidade('EMAILS_COMPRA')) || '';
}

/**
 * Número do PEDIDO DE FIO. Cada unidade tem seu próprio ponto de partida
 * (usado só enquanto a Propriedade do script NUMERO_PEDIDO_FIO_<UNIDADE>
 * não existir — depois disso quem manda é a propriedade). Pode ser ajustado
 * na mão na tela (ver `_numeroPedidoEscolhido`); só avança quando o e-mail
 * é EFETIVAMENTE enviado (`_definirNumeroPedido`, chamada só depois do
 * MailApp.sendEmail dar certo) — imprimir ou só abrir a tela não consome o
 * número; ele fica parado até o próximo envio.
 */
var NUMERO_PEDIDO_INICIAL_POR_UNIDADE = {
  CEARA: 784,
  BAHIA: 707
};
var NUMERO_PEDIDO_INICIAL_PADRAO = 1; // fallback p/ unidade sem valor definido acima

function _numeroPedidoAtual() {
  var unidade = _unidadeAtivaId || CONFIG.UNIDADE_PADRAO;
  var v = PropertiesService.getScriptProperties().getProperty(_propUnidade('NUMERO_PEDIDO_FIO'));
  var n = parseInt(v, 10);
  if (v && !isNaN(n)) return n;
  return NUMERO_PEDIDO_INICIAL_POR_UNIDADE.hasOwnProperty(unidade)
    ? NUMERO_PEDIDO_INICIAL_POR_UNIDADE[unidade]
    : NUMERO_PEDIDO_INICIAL_PADRAO;
}

/** Grava explicitamente o próximo número do pedido desta unidade. */
function _definirNumeroPedido(n) {
  PropertiesService.getScriptProperties().setProperty(_propUnidade('NUMERO_PEDIDO_FIO'), String(n));
}

/**
 * Número do ÚLTIMO pedido REALMENTE enviado por e-mail nesta unidade (ou
 * null se nenhum envio aconteceu ainda) — diferente de `_numeroPedidoAtual`,
 * que já é o PRÓXIMO número (reservado, ainda não usado). Usado pelas telas
 * que só exibem a lista (Relatório, Quantidade Tingida): elas mostram o
 * pedido que já foi mandado, e só trocam de número quando outro e-mail for
 * enviado de verdade — ver `_numeroPedidoRelatorio`.
 */
function _ultimoNumeroPedidoEnviado() {
  var v = PropertiesService.getScriptProperties().getProperty(_propUnidade('NUMERO_PEDIDO_FIO_ULTIMO_ENVIADO'));
  var n = parseInt(v, 10);
  return (v && !isNaN(n)) ? n : null;
}
function _definirUltimoNumeroPedidoEnviado(n) {
  PropertiesService.getScriptProperties().setProperty(_propUnidade('NUMERO_PEDIDO_FIO_ULTIMO_ENVIADO'), String(n));
}

/**
 * Número a exibir nas telas de leitura (Relatório, Quantidade Tingida): o do
 * último e-mail já enviado. Antes do primeiro envio desta unidade (nenhum
 * "último" ainda gravado), cai no próximo da sequência — não tem outro
 * número pra mostrar até o primeiro pedido realmente sair.
 */
function _numeroPedidoRelatorio() {
  var u = _ultimoNumeroPedidoEnviado();
  return u != null ? u : _numeroPedidoAtual();
}

/**
 * Número a usar no envio: o que o master digitou no campo (se for um
 * inteiro positivo válido) ou, na falta dele, o próximo da sequência
 * automática. Permite ajustar manualmente sem quebrar a numeração — o
 * próximo envio automático passa a contar a partir do número USADO agora,
 * seja ele manual ou automático (ver `enviarRelatorioCompra`).
 */
function _numeroPedidoEscolhido(numeroManual) {
  var n = parseInt(numeroManual, 10);
  if (numeroManual !== undefined && numeroManual !== null &&
      String(numeroManual).trim() !== '' && !isNaN(n) && n > 0) {
    return n;
  }
  return _numeroPedidoAtual();
}

/** Número do pedido pendente (sem consumir) e a data de hoje — para o cabeçalho
 * do relatório (impressão) antes mesmo de enviar o e-mail. */
function obterNumeroPedido(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  return {
    ok: true,
    numero: _numeroPedidoAtual(),
    data: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy')
  };
}

/** Remove acentos preservando maiúsculas/minúsculas (usado no nome do arquivo do PDF). */
function _semAcento(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Envia a relação de compra (tingimento) por e-mail para os destinatários
 * salvos, em anexo um PDF no formato "PEDIDO DE FIO MARFIM <UNIDADE>" (com
 * data de emissão e número do pedido). O número só avança depois do envio
 * dar certo.
 *
 * O envio é só uma FOTO numerada do que está em aberto — NÃO remove nada de
 * PENDENCIA_COMPRA. A lista é um backlog vivo: um item só sai dela quando
 * dá baixa de verdade (embarque confirmado — ver `gravarEmbarque`, em
 * Embarque.gs — ou remoção manual, `removerItemPendente`), não quando é só
 * mencionado num e-mail. Cada envio tem seu próprio número sequencial, só
 * para controle/rastreio de qual pedido foi mandado quando.
 *
 * Retorna { ok, destinatarios, numero } ou lança erro claro.
 */
function enviarRelatorioCompra(token, numeroManual, dataFimAnalise) {
  var s = exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  var lista = _destinatariosCompra().split(/[;,]/)
    .map(function (e) { return e.trim(); })
    .filter(function (e) { return e && e.indexOf('@') !== -1; });
  if (!lista.length) {
    throw new Error('Informe pelo menos um e-mail de destino (separados por ;).');
  }
  var regs = _ordenarPorDataLimite(lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).filter(_emAberto));
  if (!regs.length) {
    throw new Error('Não há itens em aberto na relação de compra para enviar. Gere a compra primeiro.');
  }

  var unidade = CONFIG.getUnidadeInfo(s.unidade).rotulo.toUpperCase();
  var numero = _numeroPedidoEscolhido(numeroManual);
  var agora = new Date();
  var dataFmt = Utilities.formatDate(agora, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  var html = _relatorioCompraHTML(regs, numero, dataFmt, unidade);
  var pdf = Utilities.newBlob(html, MimeType.HTML, 'pedido.html').getAs(MimeType.PDF)
    .setName('Pedido de Fio Marfim ' + _semAcento(unidade) + ' no ' + numero + '.pdf');

  var assunto = 'Pedido de Fio Marfim ' + unidade + ' nº ' + numero + ' - ' + dataFmt;
  _enviarEmailSistema({
    to: lista.join(','),
    subject: assunto,
    htmlBody: '<p style="font-family:Arial,Helvetica,sans-serif;color:#1c2733">Segue em anexo o Pedido ' +
      'de Fio Marfim ' + unidade + ' nº <b>' + numero + '</b>, emitido em <b>' + dataFmt + '</b>.</p>',
    attachments: [pdf]
  });
  // A partir daqui o e-mail já saiu — tudo que segue é só registro, não pode
  // mais dar erro "de negócio" (o pedido já foi feito de verdade). PENDENCIA_
  // COMPRA continua intacta: enviar é só uma foto numerada do que está em
  // aberto, não uma baixa (ver docstring acima).

  // Só agora — o e-mail já saiu. Avança a partir do número USADO (manual ou
  // automático), não do que estava salvo antes — é assim que um ajuste
  // manual "gruda" na sequência dali pra frente.
  _definirNumeroPedido(numero + 1);
  // Registra também como "último enviado" — é isso que as telas de leitura
  // (Relatório, Quantidade Tingida) mostram, pra não exibirem o próximo
  // número (ainda não usado) antes da hora.
  _definirUltimoNumeroPedidoEnviado(numero);
  // Guarda a data final da análise que gerou esse envio — a próxima Análise
  // de Compra já abre com "data inicial" nesse valor, pra continuar de onde
  // esta parou (ver `obterUltimaDataFimCompra`).
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dataFimAnalise || ''))) {
    PropertiesService.getScriptProperties()
      .setProperty(_propUnidade('ULTIMA_DATA_FIM_COMPRA'), String(dataFimAnalise));
  }
  return { ok: true, destinatarios: lista.length, numero: numero };
}

/**
 * Data final da última análise cujo pedido foi efetivamente enviado por
 * e-mail (unidade atual) — usada pra pré-preencher a "data inicial" da
 * próxima Análise de Compra, continuando de onde a anterior parou.
 * @return {Object} { ok, data } — data em 'yyyy-MM-dd', ou '' se nunca houve envio.
 */
function obterUltimaDataFimCompra(token) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER]);
  var v = PropertiesService.getScriptProperties().getProperty(_propUnidade('ULTIMA_DATA_FIM_COMPRA'));
  return { ok: true, data: v || '' };
}

/**
 * Escolhe fonte, padding das células, tamanho do logo e do título conforme a
 * quantidade de linhas do relatório — quanto mais itens, mais compacto —, pra
 * tentar caber tudo numa única página A4 retrato. É um ajuste aproximado:
 * listas muito longas ainda podem passar para uma segunda página. Usado pelo
 * Pedido de Fio (`_relatorioCompraHTML`) e pela Confirmação de Embarque
 * (`_confirmacaoEmbarqueHTML`, em Embarque.gs).
 */
function _densidadeRelatorio(qtdLinhas) {
  if (qtdLinhas <= 28) return { fonte: 11, pad: '4px 6px', logo: 44, titulo: 16 };
  if (qtdLinhas <= 42) return { fonte: 9.5, pad: '3px 5px', logo: 36, titulo: 15 };
  if (qtdLinhas <= 60) return { fonte: 8, pad: '2px 4px', logo: 30, titulo: 14 };
  return { fonte: 7, pad: '1px 3px', logo: 26, titulo: 13 };
}

/** Estilo de página A4 retrato com margens pequenas (pro PDF caber melhor). */
function _cssPaginaRetrato() {
  return '<style>@page{size:A4 portrait;margin:8mm}body{margin:0}' +
    'table{border-collapse:collapse}</style>';
}

/** Monta o HTML do relatório de compra (usado no e-mail e no PDF anexado).
 * `unidade` é o rótulo da unidade (ex.: 'BAHIA') pro título — sem ele, o
 * título sai sem nome de unidade (nunca fixo no Ceará). Compacto e em retrato
 * (ver `_densidadeRelatorio`) pra caber numa página. */
function _relatorioCompraHTML(regs, numero, dataFmt, unidade) {
  var cols = [
    ['GERADO_EM', 'Solicitado em'],
    ['ITEM', 'Item'], ['DESCRICAO', 'Descrição'], ['CLIENTE', 'Cliente'],
    ['SUGERIDO', 'Total (kg)'],
    ['DATA_LIMITE', 'Data limite'], ['OBS', 'Observação']
  ];
  var d = _densidadeRelatorio(regs.length);
  var thStyle = 'border:1px solid #cbd5e1;padding:' + d.pad + ';background:#0F5FA0;' +
    'color:#fff;text-align:left;font-size:' + d.fonte + 'px';
  var tdStyle = 'border:1px solid #cbd5e1;padding:' + d.pad + ';font-size:' + d.fonte + 'px';
  var th = cols.map(function (c) { return '<th style="' + thStyle + '">' + c[1] + '</th>'; }).join('');
  // Linha que é RESÍDUO de embarque parcial ("saldo") sai marcada: selo SALDO
  // ao lado do item e, sob o total, quanto era o pedido e quanto já saiu —
  // senão o resíduo parece pedido novo e é tingido de novo. Só texto e borda
  // preta (sem depender de cor, pra sair igual em impressão P&B).
  var temSaldo = false;
  var fonteSelo = Math.max(6, d.fonte - 2);
  var seloSaldo = '<span style="border:1px solid #000;padding:0 3px;font-size:' + fonteSelo +
    'px;font-weight:bold;color:#000">SALDO</span>';
  var rows = regs.map(function (r) {
    var jaEmb = _jaEmbarcadoDaLinha(r);
    if (jaEmb > 0) temSaldo = true;
    return '<tr>' + cols.map(function (c) {
      var v = (c[0] === 'DATA_LIMITE' || c[0] === 'GERADO_EM') ? _soData(r[c[0]]) : r[c[0]];
      if (v === '' || v == null) v = '';
      if (jaEmb > 0 && c[0] === 'ITEM') {
        v = v + ' ' + seloSaldo;
      } else if (jaEmb > 0 && c[0] === 'SUGERIDO') {
        v = '<b>' + v + '</b><div style="font-size:' + fonteSelo + 'px;font-weight:normal">saldo de ' +
          _numeroBR((Number(r.SUGERIDO) || 0) + jaEmb) + '<br>já saiu ' + _numeroBR(jaEmb) + '</div>';
      }
      return '<td style="' + tdStyle + '">' + v + '</td>';
    }).join('') + '</tr>';
  }).join('');
  var legendaSaldo = temSaldo
    ? '<p style="font-size:' + d.fonte + 'px;margin:8px 0 0">' + seloSaldo + ' = resíduo de embarque ' +
      'parcial: o pedido original já saiu em parte. Não é pedido novo — confira antes de tingir.</p>'
    : '';
  // CONFIG.LOGO_URL: URL externa fixa (ver Config.gs) — sem arquivo/base64
  // embutido; se o link não carregar, o e-mail só fica sem a imagem (alt).
  var tituloTxt = '<h1 style="color:#0B4576;margin:0 0 3px;font-size:' + d.titulo + 'px;letter-spacing:.02em">' +
    ('PEDIDO DE FIO MARFIM ' + (unidade || '')).trim() + '</h1>' +
    '<p style="margin:0;font-size:11px;color:#334155">Data: <b>' + dataFmt + '</b>' +
    ' &nbsp;&nbsp; Nº: <b>' + numero + '</b></p>';
  var cabecalho = '<table style="border-collapse:collapse;margin-bottom:8px"><tr>' +
    '<td style="padding:0 10px 0 0;vertical-align:middle">' +
      '<img src="' + CONFIG.LOGO_URL + '" alt="Marfim" style="height:' + d.logo + 'px;width:auto;display:block"></td>' +
    '<td style="vertical-align:middle">' + tituloTxt + '</td>' +
  '</tr></table>';
  return _cssPaginaRetrato() +
    '<div style="font-family:Arial,Helvetica,sans-serif;color:#1c2733">' +
    cabecalho +
    '<table style="border-collapse:collapse;width:100%;table-layout:auto">' +
    '<thead><tr>' + th + '</tr></thead><tbody>' + rows + '</tbody></table>' +
    legendaSaldo +
    '<p style="color:#64748b;font-size:9px;margin-top:8px">Enviado automaticamente pelo sistema Marfim.</p></div>';
}

/**
 * Marca itens como PRIORIDADE/URGENTE: grava a marcação na OBSERVAÇÃO de cada
 * item (somando ao que já houver, sem apagar) e dispara UM e-mail curto aos
 * mesmos destinatários da compra, listando os itens urgentes e a data desejada
 * (quando informada — NÃO altera a data limite original, é só pra sinalizar).
 * Usado pelo papel Programação e pelo master (botão dedicado "Enviar urgência"
 * na tela de Tingimento).
 * @param {Object} params { itens: [{id, dataUrgencia}] }
 */
function enviarUrgenciaTingimento(token, params) {
  var s = exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.PROGRAMACAO]);
  params = params || {};
  var marcados = (params.itens || []).filter(function (it) { return it && it.id; });
  if (!marcados.length) throw new Error('Marque ao menos um item como prioridade antes de enviar.');

  var lista = _destinatariosCompra().split(/[;,]/)
    .map(function (e) { return e.trim(); })
    .filter(function (e) { return e && e.indexOf('@') !== -1; });
  if (!lista.length) {
    throw new Error('Não há e-mails de destino configurados (mesma lista da tela de Tingimento).');
  }

  // Identifica cada item pelo ID_LINHA (estável), não pela posição — a
  // posição desloca a cada remoção e podia marcar urgência no item errado.
  var porId = {};
  lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).forEach(function (r) { porId[r.ID_LINHA] = r; });

  var detalhes = [];
  marcados.forEach(function (it) {
    var r = porId[it.id];
    if (!r) return;
    var dataUrg = String(it.dataUrgencia == null ? '' : it.dataUrgencia).trim();
    var qtdUrg = Number(it.qtdUrgencia) || 0;
    var nota = 'URGENTE' + (qtdUrg > 0 ? ' ' + qtdUrg + ' kg' : '') +
      (dataUrg ? ' (prioridade para ' + dataUrg + ')' : '');
    var obsAtual = String(r.OBS == null ? '' : r.OBS).trim();
    var novaObs = obsAtual ? (obsAtual + ' | ' + nota) : nota;
    atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, r.__row, 'OBS', novaObs);
    detalhes.push({
      item: _itemDeCelula(r.ITEM), descricao: _itemDeCelula(r.DESCRICAO), cliente: _textoCelula(r.CLIENTE),
      dataUrgencia: dataUrg, qtdUrgencia: qtdUrg
    });
  });
  if (!detalhes.length) throw new Error('Os itens marcados não foram encontrados (recarregue a tela e tente de novo).');

  var unidade = CONFIG.getUnidadeInfo(s.unidade).rotulo.toUpperCase();
  var dataFmt = Utilities.formatDate(new Date(), 'America/Fortaleza', 'dd/MM/yyyy HH:mm');
  _enviarEmailSistema({
    to: lista.join(','),
    subject: 'URGENTE · Prioridade de tingimento ' + unidade + ' — ' + detalhes.length + ' item(ns)',
    htmlBody: _urgenciaTingimentoHTML(detalhes, unidade, s.usuario, dataFmt)
  });
  return { ok: true, marcados: detalhes.length, destinatarios: lista.length };
}

/**
 * Cancela/limpa a marcação de URGENTE da observação de itens (tira os trechos
 * "URGENTE ..." da OBS, sem apagar o resto). Usado pelo master e Programação
 * pra desfazer uma urgência marcada por engano. Não "desenvia" o e-mail — só
 * limpa o registro na observação.
 * @param {Object} params { ids: [idLinha, ...] }
 */
function limparUrgenciaTingimento(token, params) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.PROGRAMACAO]);
  params = params || {};
  var ids = (params.ids || []).map(function (v) { return String(v == null ? '' : v).trim(); }).filter(Boolean);
  if (!ids.length) throw new Error('Nenhum item informado para limpar.');
  var porId = {};
  lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).forEach(function (r) { porId[r.ID_LINHA] = r; });
  var limpos = 0;
  ids.forEach(function (id) {
    var r = porId[id];
    if (!r) return;
    var obs = String(r.OBS == null ? '' : r.OBS);
    // Remove os trechos que começam com "URGENTE" (separados por " | ").
    var partes = obs.split(' | ').filter(function (p) {
      return p.trim().toUpperCase().indexOf('URGENTE') !== 0;
    });
    var nova = partes.join(' | ').trim();
    if (nova !== obs.trim()) {
      atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, r.__row, 'OBS', nova);
      limpos++;
    }
  });
  return { ok: true, limpos: limpos };
}

/** HTML do e-mail de urgência (ver `enviarUrgenciaTingimento`). */
function _urgenciaTingimentoHTML(detalhes, unidade, autor, dataFmt) {
  function th(t) {
    return '<th style="border:1px solid #cbd5e1;padding:7px 9px;background:#B91C1C;' +
      'color:#fff;text-align:left;font-size:13px">' + t + '</th>';
  }
  function td(v) {
    return '<td style="border:1px solid #cbd5e1;padding:6px 9px;font-size:13px">' + v + '</td>';
  }
  var rows = detalhes.map(function (d) {
    return '<tr>' +
      '<td style="border:2px solid #B91C1C;padding:8px 12px;background:#FEE2E2;color:#B91C1C;' +
        'font-size:22px;font-weight:bold;white-space:nowrap">' + _escHtmlEmail(d.item) + '</td>' + td(_escHtmlEmail(d.descricao) || '—') +
      td(_escHtmlEmail(d.cliente) || '—') +
      td(Number(d.qtdUrgencia) > 0 ? (d.qtdUrgencia + ' kg') : '—') +
      td(d.dataUrgencia ? _escHtmlEmail(d.dataUrgencia) : '—') + '</tr>';
  }).join('');
  return '<div style="font-family:Arial,Helvetica,sans-serif;color:#1c2733">' +
    '<table style="border-collapse:collapse;margin-bottom:14px"><tr>' +
      '<td style="padding:0 14px 0 0;vertical-align:middle">' +
        '<img src="' + CONFIG.LOGO_URL + '" alt="Marfim" style="height:48px;width:auto;display:block"></td>' +
      '<td style="vertical-align:middle">' +
        '<h1 style="color:#B91C1C;margin:0 0 4px;font-size:20px">TINGIMENTO URGENTE — ' + unidade + '</h1>' +
        '<p style="margin:0;font-size:13px;color:#334155">Solicitado por <b>' + _escHtmlEmail(autor) +
          '</b> em ' + dataFmt + ' (horário de Fortaleza)</p></td>' +
    '</tr></table>' +
    '<p style="font-size:14px;margin:0 0 10px">Os itens abaixo são <b style="color:#B91C1C">prioridade</b> — ' +
      'favor priorizar o tingimento/entrega (a quantidade prioritária pode ser menor que o pedido total):</p>' +
    '<table style="border-collapse:collapse"><thead><tr>' +
      ['COR', 'Descrição', 'Cliente', 'Prioridade (kg)', 'Prioridade para'].map(th).join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table>' +
    '<p style="color:#64748b;font-size:12px;margin-top:14px">Enviado automaticamente pelo sistema Marfim.</p></div>';
}

/**
 * Grava o nº de VOLUMES (caixas) de um item da lista pendente. Quem informa é
 * o tingimento (tela Quantidade Tingida); o almoxarifado 1 pode corrigir na
 * tela Confirmar Embarque, caso venha errado. Vazio limpa o campo.
 */
function salvarVolumesItem(token, linha, volumes) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO, CONFIG.PAPEIS.ALMOX1]);
  linha = parseInt(linha, 10);
  if (!linha) throw new Error('Linha inválida.');
  var txt = String(volumes == null ? '' : volumes).trim();
  var valor = '';
  if (txt !== '') {
    var n = parseFloat(txt.replace(',', '.'));
    if (isNaN(n) || n < 0) throw new Error('Volumes inválido: informe um número (ou deixe vazio).');
    valor = n;
  }
  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA); // garante que a coluna VOLUMES existe (planilha antiga pode não ter)
  atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, linha, 'VOLUMES', valor);
  return { ok: true, volumes: valor };
}

/**
 * Libera uma QUANTIDADE (com os volumes daquele lote) do item pra expedição
 * embarcar — ação exclusiva do Tingimento (ou master), na tela Quantidade
 * Tingida. Antes de liberar, o item não aparece pra expedição na tela
 * Confirmar Embarque (ver o filtro em `carregarListaConfirmarEmbarque`, no
 * cliente, sobre a leitura de `obterListaFioParaTingir`).
 *
 * `quantidade` SUBSTITUI o valor liberado anterior (não soma) — é "quanto
 * está pronto pra sair AGORA", e pode ser MENOR do que o total já tingido:
 * o que não for liberado fica RETIDO (o Tingimento continua vendo como "Já
 * tingido" normalmente, só que a expedição não enxerga essa parte). Liberar
 * 0 (ou não liberar nada) tira o item de Confirmar Embarque.
 *
 * `volumes` vai junto porque agora representa os volumes DESSE lote sendo
 * liberado — não faz sentido informar separado, já que o volume depende de
 * quanto realmente vai embarcar (ver pedido do usuário).
 */
function liberarParaEmbarque(token, linha, quantidade, volumes) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  linha = parseInt(linha, 10);
  if (!linha || linha < 2) throw new Error('Linha inválida.');
  var qtd = Number(quantidade);
  if (isNaN(qtd) || qtd < 0) throw new Error('Quantidade a liberar inválida.');

  var linhaAtual = lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).filter(function (r) { return r.__row === linha; })[0];
  if (!linhaAtual) throw new Error('Item não encontrado — a lista pode ter mudado, recarregue a tela.');
  var baseline = Number(linhaAtual.TINGIDO_BASELINE) || 0;
  var dyedTotal = Math.max(0, _tingidoDaLinha(_tingidoPorItem(), linhaAtual.ID_LINHA, linhaAtual.ITEM) - baseline);
  if (qtd > dyedTotal + 0.01) {
    throw new Error('Não é possível liberar ' + qtd + 'kg — só há ' + dyedTotal + 'kg tingido(s) e ainda não ' +
      'embarcado(s) desse item.');
  }

  var vol = '';
  var volTxt = String(volumes == null ? '' : volumes).trim();
  if (volTxt !== '') {
    var v = parseFloat(volTxt.replace(',', '.'));
    if (isNaN(v) || v < 0) throw new Error('Volumes inválido: informe um número (ou deixe vazio).');
    vol = v;
  }

  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA); // garante que as colunas existem (planilha antiga pode não ter)
  atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, linha, 'PRONTO_EMBARQUE', qtd || '');
  atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, linha, 'VOLUMES', vol);
  return { ok: true, liberado: qtd, volumes: vol };
}

/** Campos do rascunho da Confirmar Embarque (ver `salvarRascunhoEmbarque`). */
var CAMPOS_RASCUNHO_EMBARQUE = ['EMBARQUE_QTD_RASCUNHO', 'EMBARQUE_OBS_RASCUNHO'];

/**
 * Salva o rascunho COMPARTILHADO da tela Confirmar Embarque — a quantidade a
 * confirmar e a observação de UM item, assim que o usuário edita (não espera
 * o botão "Confirmar Embarque"). Antes disso, essas duas edições só
 * existiam no navegador de quem digitou: recarregar a página, ou qualquer
 * outro usuário olhando a mesma tela (inclusive o master), não via nada —
 * cada um enxergava só o valor original (o total já tingido).
 *
 * As duas colunas somem sozinhas quando o item é confirmado/baixado (a
 * linha sai da lista, ou — se sobrar resíduo — é limpa em
 * `_baixarPendenciaCompraPorEmbarque`), pra não deixar rascunho de uma
 * rodada anterior confundindo a próxima.
 */
function salvarRascunhoEmbarque(token, linha, campo, valor) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.ALMOX1]);
  linha = parseInt(linha, 10);
  if (!linha || linha < 2) throw new Error('Linha inválida.');
  if (CAMPOS_RASCUNHO_EMBARQUE.indexOf(campo) === -1) throw new Error('Campo não editável: ' + campo);
  var v = String(valor == null ? '' : valor);
  if (campo === 'EMBARQUE_QTD_RASCUNHO' && v.trim() !== '') {
    var n = parseFloat(v.trim().replace(',', '.'));
    if (isNaN(n) || n < 0) throw new Error('Quantidade inválida: informe um número (ou deixe vazio).');
    v = String(n);
  }
  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA); // garante que a coluna do rascunho existe (planilha antiga pode não ter)
  atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, linha, campo, v);
  return { ok: true };
}

/** Campos editáveis no painel de tingimento. */
var CAMPOS_TINGIMENTO_EDITAVEIS = ['OBS', 'DATA_LIMITE'];

/** Salva um campo editável do painel de tingimento (na lista pendente,
 * PENDENCIA_COMPRA — enviar por e-mail não move nem trava esses campos).
 * Identifica a linha pelo ID_LINHA (estável), não pela posição na planilha —
 * a posição desloca a cada exclusão e podia levar a editar o item errado. */
function salvarCampoTingimento(token, id, campo, valor) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  id = String(id == null ? '' : id).trim();
  if (!id) throw new Error('Item inválido — recarregue a tela e tente de novo.');
  if (CAMPOS_TINGIMENTO_EDITAVEIS.indexOf(campo) === -1) throw new Error('Campo não editável: ' + campo);
  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA); // garante que a coluna existe (planilha antiga pode não ter)
  var alvo = lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA).filter(function (r) { return r.ID_LINHA === id; })[0];
  if (!alvo) throw new Error('Item não encontrado — a lista pode ter mudado, recarregue a tela.');
  atualizarCelula(CONFIG.SHEETS.PENDENCIA_COMPRA, alvo.__row, campo, valor == null ? '' : String(valor));
  return { ok: true };
}

/**
 * Remove manualmente UMA linha da lista pendente (PENDENCIA_COMPRA) — uso
 * típico: sobrou um resíduo pequeno depois de uma baixa automática por
 * embarque (ex.: pediu 50, chegaram 47, sobraram 3 — ver
 * `_baixarPendenciaCompraPorEmbarque`, em Embarque.gs) e o master decide que
 * não vale mais a pena esperar por aquele tanto. Ação pontual (uma linha só)
 * — para zerar a lista inteira, ver `excluirRelacaoDeCompra`.
 *
 * Identifica o item pelo ID_LINHA (estável), não pela posição na planilha
 * (`__row`): a posição desloca a cada linha removida, e o cliente guarda a
 * lista em cache — se um segundo item fosse removido em seguida sem
 * recarregar a tela, a posição enviada podia já apontar pra OUTRO item, que
 * seria excluído em silêncio.
 */
function removerItemPendente(token, id) {
  exigirSessao(token, [CONFIG.PAPEIS.MASTER, CONFIG.PAPEIS.TINGIMENTO]);
  id = String(id == null ? '' : id).trim();
  if (!id) throw new Error('Item inválido — recarregue a tela e tente de novo.');
  var regs = lerRegistros(CONFIG.SHEETS.PENDENCIA_COMPRA);
  var existe = regs.some(function (r) { return r.ID_LINHA === id; });
  if (!existe) throw new Error('Item não encontrado — a lista pode ter mudado, recarregue a tela.');

  var linhasFinais = regs
    .filter(function (r) { return r.ID_LINHA !== id; })
    .map(function (r) {
      return RELACAO_COMPRA_HEADERS.map(function (h) { return r[h] == null ? '' : r[h]; });
    });
  _prepararAbaCompra(CONFIG.SHEETS.PENDENCIA_COMPRA); // garante cabeçalho/coluna de item como texto
  reescreverAba(CONFIG.SHEETS.PENDENCIA_COMPRA, RELACAO_COMPRA_HEADERS, linhasFinais);
  return { ok: true };
}

/**
 * Histórico de um item na aba ESTOQUE.
 *
 * A busca é **exata por padrão**: quem digita `10` quer o item `10`, não
 * `100`, `1000` e `1020` (era o que acontecia quando a busca só olhava
 * "contém"). Só quando NENHUM item bate exatamente é que cai na busca por
 * "contém" — assim uma busca parcial continua achando o que se procura.
 * Passe `modo = 'contem'` para forçar a busca ampla (o botão "ver todos"
 * da tela usa isso).
 *
 * @return {Object} { ok, cabecalho, linhas, total, truncado, exato,
 *                    outrosItens: [itens parecidos que ficaram de fora],
 *                    outrosRegistros: quantos registros esses itens têm }
 */
function consultarHistoricoItem(token, termo, modo) {
  exigirSessao(token); // qualquer usuário autenticado pode consultar
  termo = String(termo == null ? '' : termo).trim();
  var vazio = {
    ok: true, cabecalho: [], linhas: [], total: 0, truncado: false,
    exato: false, outrosItens: [], outrosRegistros: 0
  };
  if (!termo) return vazio;

  var sh = _aba(CONFIG.SHEETS.ESTOQUE, null, _ssMestre());
  if (!sh) throw new Error('Aba "ESTOQUE" não encontrada na planilha mestre.');
  var last = sh.getLastRow();
  if (last < 2) return vazio;

  var vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  var header = vals.shift();
  var normHeader = header.map(function (h) { return _norm(h); });
  var iItem = normHeader.indexOf('item');
  if (iItem < 0) iItem = 1; // fallback: coluna B
  var iData = normHeader.indexOf('data');

  var alvo = _norm(termo);
  var exatas = [];      // item IGUAL ao digitado
  var parciais = [];    // item que só CONTÉM o digitado (100, 1000, 1020…)
  var rotuloParcial = {}; // itemNormalizado -> como está escrito na planilha
  for (var r = 0; r < vals.length; r++) {
    var bruto = vals[r][iItem];
    var it = _norm(bruto);
    if (!it) continue;
    if (it === alvo) {
      exatas.push(r); // índice da linha (desempate na ordenação abaixo)
    } else if (it.indexOf(alvo) !== -1) {
      parciais.push(r);
      if (!rotuloParcial[it]) rotuloParcial[it] = String(bruto).trim();
    }
  }

  var amplo = String(modo || '') === 'contem';
  var exato = !amplo && exatas.length > 0;
  var achadas = exato ? exatas : exatas.concat(parciais);
  // Itens parecidos que a busca exata deixou de fora (a tela oferece "ver todos").
  var outrosItens = exato
    ? Object.keys(rotuloParcial).map(function (k) { return rotuloParcial[k]; })
        .sort(function (a, b) { return a.localeCompare(b); })
    : [];
  var outrosRegistros = exato ? parciais.length : 0;

  // Ordena da data mais recente para a mais antiga. Na MESMA data/hora (vários
  // lançamentos gravados no mesmo segundo), a linha mais abaixo — o último
  // lançamento — vem primeiro; sem isso o topo mostrava o saldo do primeiro (v1.7.1).
  if (iData >= 0) {
    var ts = {};
    achadas.forEach(function (i) {
      var d = _parseData(vals[i][iData]);
      ts[i] = d ? d.getTime() : -Infinity;
    });
    achadas.sort(function (a, b) { return (ts[b] - ts[a]) || (b - a); });
  } else {
    achadas.reverse(); // sem coluna Data: assume ordem cronológica na planilha
  }

  var LIMITE = 1000;
  var truncado = achadas.length > LIMITE;
  if (truncado) achadas = achadas.slice(0, LIMITE); // já ordenado: as mais recentes

  var cabecalho = header.map(function (h, i) {
    var t = (h == null ? '' : String(h)).trim();
    return t || ('Col ' + (i + 1));
  });
  var linhas = achadas.map(function (i) { return vals[i].map(_formatarCelula); });

  return {
    ok: true, cabecalho: cabecalho, linhas: linhas, total: linhas.length, truncado: truncado,
    exato: exato, outrosItens: outrosItens.slice(0, 30), outrosRegistros: outrosRegistros
  };
}

/**
 * Lista os itens distintos da aba ESTOQUE (para o autocomplete da consulta).
 * Usa cache de 30 min para não reler a aba a cada abertura da tela — a
 * chave leva a unidade ativa (ver `_propUnidade`), senão uma unidade
 * "empresta" a lista de itens da outra enquanto o cache está quente.
 */
function listarItensEstoque(token) {
  exigirSessao(token);
  var chave = 'itensEstoque_' + (_unidadeAtivaId || CONFIG.UNIDADE_PADRAO);
  var cache = CacheService.getScriptCache();
  var cached = cache.get(chave);
  if (cached) return { ok: true, itens: JSON.parse(cached) };

  var sh = _aba(CONFIG.SHEETS.ESTOQUE, null, _ssMestre());
  if (!sh) return { ok: true, itens: [] };
  var last = sh.getLastRow();
  if (last < 2) return { ok: true, itens: [] };

  var vals = sh.getRange(1, 1, last, sh.getLastColumn()).getValues();
  var normHeader = vals.shift().map(function (h) { return _norm(h); });
  var iItem = normHeader.indexOf('item');
  if (iItem < 0) iItem = 1;

  var visto = {};
  vals.forEach(function (r) {
    var it = r[iItem];
    if (it === '' || it == null) return;
    var s = String(it).trim();
    if (s) visto[s] = true;
  });
  var itens = Object.keys(visto).sort(function (a, b) { return a.localeCompare(b); });
  try { cache.put(chave, JSON.stringify(itens), 1800); } catch (e) {}
  return { ok: true, itens: itens };
}

/** Extrai só a data (dd/MM/aaaa) de um Date/serial/texto; '' quando vazio. */
function _soData(v) {
  if (v === '' || v == null) return '';
  if (v instanceof Date) {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }
  var s = String(v);
  var m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return m[0];
  var iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];
  return s;
}

/** Formata valores de célula para exibição (datas em dd/MM/aaaa HH:mm:ss). */
function _formatarCelula(v) {
  if (v instanceof Date) {
    return isNaN(v.getTime())
      ? ''
      : Utilities.formatDate(v, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
  }
  return v == null ? '' : v;
}
