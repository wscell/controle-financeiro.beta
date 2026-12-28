/**
 * Controle Financeiro — ponte entre o PWA e a planilha Google.
 *
 * COMO USAR (resumo; passo a passo completo no README do pacote):
 * 1. Abra a planilha "Controle Financeiro - Wallace".
 * 2. Menu Extensões > Apps Script.
 * 3. Apague o código que estiver lá e cole TODO este arquivo.
 * 4. Troque TROQUE_ESTA_CHAVE abaixo por uma chave secreta sua
 *    (uma frase longa que só você sabe). É essa chave que você vai
 *    colar no app, em Ajustes > Sincronização.
 * 5. Implantar > Nova implantação > App da Web:
 *    - Executar como: Eu (seu e-mail)
 *    - Quem pode acessar: Qualquer pessoa
 *    (o acesso é protegido pela chave secreta: sem ela, nada é lido
 *     nem gravado — a resposta é só um erro de não autorizado.)
 * 6. Copie a URL do App da Web e cole no app junto com a chave.
 */

// >>> TROQUE pela sua chave secreta (mantenha as aspas) <<<
var CHAVE_SECRETA = 'TROQUE_ESTA_CHAVE';

var FUSO = 'America/Sao_Paulo';

function doGet(e) {
  if (!chaveOk_(e && e.parameter && e.parameter.token)) return naoAutorizado_();
  try {
    return json_({ ok: true, dados: lerPlanilha_() });
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}

function doPost(e) {
  var corpo = {};
  try { corpo = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  if (!chaveOk_(corpo.token)) return naoAutorizado_();
  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    if (corpo.acao === 'lancamento') {
      gravarLancamento_(corpo);
      return json_({ ok: true, dados: lerPlanilha_() });
    }
    return json_({ ok: false, erro: 'Ação desconhecida: ' + corpo.acao });
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  } finally {
    trava.releaseLock();
  }
}

function chaveOk_(token) {
  return !!token && CHAVE_SECRETA !== 'TROQUE_ESTA_CHAVE' && String(token) === CHAVE_SECRETA;
}

function naoAutorizado_() {
  // O Apps Script não deixa definir o status HTTP da resposta de um
  // App da Web, então o "401" vai dentro do JSON.
  return json_({ ok: false, status: 401, erro: 'Não autorizado: chave incorreta.' });
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function numero_(v) {
  if (typeof v === 'number') return v;
  if (v === null || v === undefined || v === '') return null;
  var n = parseFloat(String(v).replace(/[R$\s.]/g, '').replace(',', '.'));
  return isNaN(n) ? null : n;
}

function dataTexto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, FUSO, 'yyyy-MM-dd');
  return String(v || '');
}

function lerPlanilha_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // ---- Resumo ----
  var resumoValores = ss.getSheetByName('Resumo').getDataRange().getValues();
  var rotulos = {};
  var categorias = [];
  var lendoCategorias = false;
  resumoValores.forEach(function (linha) {
    var rotulo = String(linha[0] || '').trim();
    if (!rotulo) { lendoCategorias = false; return; }
    rotulos[rotulo] = linha[1];
    if (rotulo.indexOf('Gastos por categoria') === 0) { lendoCategorias = true; return; }
    if (lendoCategorias) categorias.push({ nome: rotulo, valor: numero_(linha[1]) || 0 });
  });
  function resumoNum_(trecho) {
    for (var k in rotulos) if (k.indexOf(trecho) !== -1) return numero_(rotulos[k]);
    return null;
  }
  var resumo = {
    sobra: resumoNum_('SOBRA ESTIMADA'),
    mes: dataTexto_(rotulos['Mês (primeiro dia)']),
    receita: resumoNum_('Receitas do mês'),
    fixasForaDaFatura: resumoNum_('Contas fixas fora da fatura'),
    faturasTotal: resumoNum_('Faturas atuais dos cartões'),
    dizimo: resumoNum_('Dízimo calculado'),
    obs: String(rotulos['Observação do mês'] || '')
  };
  var historico = [];
  var lendoHistorico = false;
  resumoValores.forEach(function (linha) {
    var rotulo = String(linha[0] || '').trim();
    if (rotulo === 'Histórico de meses') { lendoHistorico = true; return; }
    if (!lendoHistorico || !rotulo || rotulo === 'Mês') return;
    historico.push({ mes: rotulo, receita: numero_(linha[1]) || 0, sobra: numero_(linha[2]) || 0 });
  });

  // ---- Cartões: Cartão | Limite | Fechamento | Vencimento | Fatura atual ----
  var cartoes = ss.getSheetByName('Cartões').getDataRange().getValues().slice(1)
    .filter(function (l) { return String(l[0] || '').trim(); })
    .map(function (l) {
      return {
        nome: String(l[0]).trim(),
        diaFechamento: numero_(l[2]),
        diaVencimento: numero_(l[3]),
        fatura: numero_(l[4]) || 0
      };
    });

  // ---- Contas Fixas: Conta | Vencimento | Valor | Observações | Dentro da fatura? ----
  var contasFixas = ss.getSheetByName('Contas Fixas').getDataRange().getValues().slice(1)
    .filter(function (l) { return String(l[0] || '').trim(); })
    .map(function (l) {
      return {
        nome: String(l[0]).trim(),
        valor: numero_(l[2]),
        observacoes: String(l[3] || ''),
        dentroDaFatura: String(l[4] || '').trim().toLowerCase() === 'sim'
      };
    });

  // ---- Lançamentos: Data | Descrição | Tipo | Categoria | Forma | Status | Valor | Responsável ----
  var lancamentos = ss.getSheetByName('Lançamentos').getDataRange().getValues().slice(1)
    .filter(function (l) { return String(l[1] || '').trim(); })
    .map(function (l) {
      return {
        data: dataTexto_(l[0]),
        descricao: String(l[1]).trim(),
        tipo: String(l[2] || 'Despesa').trim(),
        categoria: String(l[3] || 'Outros').trim(),
        forma: String(l[4] || '').trim(),
        status: String(l[5] || '').trim(),
        valor: numero_(l[6]) || 0,
        responsavel: String(l[7] || 'Wallace').trim()
      };
    });

  return {
    resumo: resumo,
    cartoes: cartoes,
    categorias: categorias,
    lancamentos: lancamentos,
    contasFixas: contasFixas,
    historico: historico,
    atualizadoEm: new Date().toISOString()
  };
}

function gravarLancamento_(c) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName('Lançamentos');
  var valor = numero_(c.valor);
  if (!c.descricao || valor === null) throw new Error('Lançamento sem descrição ou valor.');
  var forma = normalizarForma_(c.forma);
  var tipo = c.tipo === 'Receita' ? 'Receita' : 'Despesa';
  var data = c.data || Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd');
  aba.appendRow([
    data,
    String(c.descricao).trim(),
    tipo,
    String(c.categoria || 'Outros').trim(),
    forma,
    String(c.status || (forma === 'Pix' || forma === 'Dinheiro' ? 'Pago' : 'Pendente')),
    valor,
    String(c.responsavel || 'Wallace').trim()
  ]);

  // Se foi no cartão, soma na fatura atual da aba Cartões
  // (despesa aumenta a fatura; receita/estorno diminui).
  var abaCartoes = ss.getSheetByName('Cartões');
  var linhas = abaCartoes.getDataRange().getValues();
  for (var i = 1; i < linhas.length; i++) {
    if (String(linhas[i][0]).toLowerCase().indexOf(forma.toLowerCase()) !== -1) {
      var atual = numero_(linhas[i][4]) || 0;
      var novo = atual + (tipo === 'Despesa' ? valor : -valor);
      abaCartoes.getRange(i + 1, 5).setValue(Math.round(novo * 100) / 100);
      break;
    }
  }
}

function normalizarForma_(forma) {
  var f = String(forma || '').toLowerCase();
  if (f.indexOf('ita') !== -1) return 'Itaú';
  if (f.indexOf('nubank') !== -1) return 'Nubank';
  if (f.indexOf('picpay') !== -1) return 'PicPay';
  if (f.indexOf('pix') !== -1) return 'Pix';
  if (f.indexOf('dinheiro') !== -1) return 'Dinheiro';
  return String(forma || 'Pix');
}
