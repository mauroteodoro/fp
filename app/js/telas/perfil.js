// Perfil: quem é a pessoa, os dados do trabalho que alimentam o simulador e as
// contas de acesso. Cada linha mostra o que está valendo e abre uma folha curta. O
// passo a passo do primeiro acesso usa as mesmas folhas, em sequência. Regras em
// motor/trabalho.js.
import { contar } from '../dados/uso.js';
import { aceiteDe } from '../dados/aceite.js';
import { html, montar, avisar } from '../ui/dom.js';
import { faltaInternet } from '../ui/rede.js';
import { icone } from '../ui/icones.js';
import { valor } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { aoTocar } from '../ui/toque.js';
import { escolherArquivos } from '../ui/arquivos.js';
import { avatar, nomeDaPessoa, fotoDaPessoa, reduzirFoto, verFoto } from '../ui/avatar.js';
import { campoMoeda, campoNumero, campoTexto, campoLista, campoSegmento, interruptor, folhaForm, topoFolha, formatarDigitacao, nHoras } from '../ui/campos.js';
import { TONS } from '../motor/assistente.js';
import { tomAtual, escolherTom } from '../ui/tom.js';
import { temPin, TAMANHO } from '../dados/pin.js';
import { pedirPinNovo } from '../ui/bloqueio.js';
import { recebeVariado, mediaDoPJ, salarioVigente, percentualDoVale, salvarTrabalho, aplicarEmDiante, descontosDoPerfil, comDesconto, valorDoDesconto, horasNoMes, horasNoturnasPorDia, faixasExtra, ganhaComissao, comissaoPadrao, ehHorista, chaveISO, JORNADAS, TIPOS_DESCONTO, FRETADO_MAXIMO, PCT_VALE_PADRAO } from '../motor/trabalho.js';
import { dadosEm, dadosAtuais, fasesDe, indiceDoMes, inicioDaAtual, momentoDaAtual, primeiraTroca, mesISO, juntarNaAtual, trocarRegime, desfazerTroca } from '../motor/fases.js';
import { estado } from '../ui/estado.js';
import { verMesNoSalario } from './salario.js';
import { recalcularSalvos } from '../motor/holerite.js';
import { CIDADES, diaMarcadoDoVale } from '../motor/calendario.js';
import { paraNumero, arredondar } from '../motor/dinheiro.js';
import { nomeMes, lerDataBR } from '../motor/datas.js';
import { gravarRaiz } from '../dados/gravacao.js';
import { conectar, reenviarConfirmacao, emailConfirmado, sair, usuarioAtual, dadosDaConta } from '../firebase.js';
import { NOME_PROVEDOR, SIMBOLO, mensagemDeLogin } from './login.js';

const mesPorExtenso = (iso) => { const [a, m] = iso.split('-').map(Number); return `${nomeMes(m - 1)} de ${a}`; };
const mesSeguinteISO = (n = 0, base = new Date()) => { const d = new Date(base.getFullYear(), base.getMonth() + n, 1); return chaveISO(d.getFullYear(), d.getMonth()); };
/** Meses para escolher a partir de quando algo vale: de `antes` meses atrás até um ano à frente. */
const opcoesDeMes = (inicio, antes) => Array.from({ length: antes + 13 }, (_, i) => mesSeguinteISO(i - antes)).filter((m) => !inicio || m >= inicio).map((m) => [m, mesPorExtenso(m)]);
/** `inicio`: primeiro mês da fase atual, para quem já trocou de regime. */
const aPartirDe = (inicio, rotulo = 'Vale a partir de', antes = 1) => campoLista('desde', rotulo, opcoesDeMes(inicio, antes), mesSeguinteISO());
const DIAS = Array.from({ length: 31 }, (_, i) => [i + 1, `Dia ${i + 1}`]);
const HORAS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`).map((h) => [h, h]);

const ehPJ = (p) => p.regime === 'PJ';
/** Já disse como trabalha? Conta nova vem com CLT de fábrica, sem ninguém ter escolhido. */
const jaEscolheu = (p) => !!(p.norte?.regimeEscolhido || p.norte?.guia || paraNumero(p.salario) > 0);
const REGIMES = [['CLT', 'Carteira assinada (CLT)', 'Salário com descontos, vale, férias e 13º.'], ['PJ', 'PJ ou autônomo', 'Recebo pelo que faturo, sem holerite.']];
const RECEBE = [['variado', 'Dias e valores variados', 'Fecho negócios e lanço cada recebimento.'], ['fixo', 'Contrato fixo por mês', 'O mesmo valor, no mesmo dia.']];
const nomeRegime = (p) => (ehPJ(p) ? 'PJ ou autônomo' : 'CLT');
/** Já tem o que guardar? Quem só marcou o regime e não preencheu nada troca sem deixar histórico. */
const temHistorico = (d) => !!d.perfilNorte.fases?.length || (jaEscolheu(d.perfil) && (Object.keys(d.configHolerite).length > 0 || paraNumero(d.perfil.salario) > 0
  || (ehPJ(d.perfil) ? d.lancamentos.some((l) => (l.natureza || l.tipo) === 'Receita') : ganhaComissao(d.perfil))));
const temVale = (p) => percentualDoVale(p) > 0;

// Quem fechou o passo a passo na hora do PIN ainda vê o lembrete no Perfil deste aparelho.
const FALTA_PIN = 'norte:falta-pin';
const marcarFaltaPin = (sim) => { try { if (sim) localStorage.setItem(FALTA_PIN, '1'); else localStorage.removeItem(FALTA_PIN); } catch { /* sem armazenamento */ } };
const faltaPin = () => { try { return !!localStorage.getItem(FALTA_PIN) && !temPin(); } catch { return false; } };

// ---------- O que cada linha mostra ----------

function resumos(dados, hoje) {
  const p = dados.perfil, n = p.norte || {};
  const salario = salarioVigente(p, hoje.getFullYear(), hoje.getMonth());
  const ad = n.adicionais || {};
  const adicionais = [ad.noturno && 'Noturno', ad.periculosidade && 'Periculosidade', !ad.periculosidade && ad.insalubridade && `Insalubridade ${ad.insalubridade}%`, ad.tempo && `Tempo de serviço ${nHoras(ad.tempo)}%`].filter(Boolean).join(', ');
  const dep = parseInt(p.dependentes, 10) || 0;
  const horaDoMes = salario / horasNoMes(p.horas, hoje.getFullYear(), hoje.getMonth());
  const jornada = JORNADAS.find(([h]) => h === String(paraNumero(p.horas) || 220));
  return [
    ['regime', 'Como trabalha', !jaEscolheu(p) ? html`<em class="per-falta">Escolher</em>` : nomeRegime(p)],
    ehPJ(p) ? ['ganhos', 'Como recebe', recebeVariado(p) ? (mediaDoPJ(p) > 0 ? html`Varia, média de ${valor(mediaDoPJ(p))}` : 'Dias e valores variados') : salario > 0 ? html`${valor(salario)}, ${n.diaSalario > 0 ? `dia ${n.diaSalario}` : '5º dia útil'}` : html`<em class="per-falta">Preencher</em>`]
      : ['salario', !jaEscolheu(p) ? 'Quanto ganha' : 'Salário bruto', salario > 0 ? (ehHorista(p) ? html`${valor(horaDoMes)} por hora` : valor(salario)) : ganhaComissao(p) ? 'Só comissão' : html`<em class="per-falta">Preencher</em>`],
    ...(ehPJ(p) ? [['profissao', 'Profissão', n.profissao || 'Opcional']] : [
      ['contrato', 'Contrato', jornada ? jornada[1] : `${nHoras(p.horas)} h por mês`],
      ['pagamento', 'Dia do salário', n.diaSalario > 0 ? `Dia ${n.diaSalario}` : '5º dia útil'],
      ['vale', 'Vale', !temVale(p) ? 'Não recebo' : html`${n.tipoVale === 'valor' && paraNumero(n.valorVale) > 0 ? valor(paraNumero(n.valorVale)) : `${nHoras(percentualDoVale(p))}%`}, dia ${diaMarcadoDoVale(p)}`],
      ['adicionais', 'Adicionais', adicionais || 'Nenhum'],
      ['regras', 'Regras da empresa', resumoDasRegras(p)],
      ['dependentes', 'Dependentes', dep ? String(dep) : 'Nenhum'],
    ]),
  ];
}

/** O que a empresa faz diferente do padrão da lei. */
function resumoDasRegras(p) {
  const r = p.norte?.regras || {};
  const [a, b, c] = faixasExtra(p);
  return [
    r.recebe === 'hora' && 'Por hora', r.comissao && 'Comissão',
    (a.pct !== 50 || b.pct !== 100 || c) && `Extra ${[a, b, c].filter(Boolean).map((f) => `${f.pct}%`).join(', ')}`,
    p.norte?.dsr === 'dias' && 'DSR pelos dias',
  ].filter(Boolean).join(', ') || 'Padrão da lei';
}
/** Opções de percentual, com o da pessoa se ele não estiver na lista. */
const percentuais = (lista, atual) => [...new Set([...lista, atual])].sort((x, y) => x - y).map((v) => [v, `${nHoras(v)}%`]);

/** Só o acesso usado para entrar (`c.usado`); sem saber qual foi, o Google antes do e-mail. */
function acessos(c) {
  const usado = c.usado || (c.conectadas[0] ?? (c.senha ? 'senha' : ''));
  const ok = html`<b class="per-ok">${icone('pagar', 14)}<span class="rot">Conectado</span></b>`;
  if (NOME_PROVEDOR[usado]) return html`<li class="per-linha">${SIMBOLO[usado]}<span>${NOME_PROVEDOR[usado]}</span>${ok}</li>`;
  // quem entrou com e-mail e ainda não tem o Google pode passar a usar ele
  return html`${usado ? html`<li class="per-linha">${icone('carta', 20)}<span>E-mail e senha</span>${ok}</li>` : ''}
    ${usado === 'senha' && !c.confirmado ? html`<li><button type="button" class="per-linha" data-confirmar-email>${icone('alerta', 20)}<span>Confirme seu e-mail<small>Toque no link do e-mail (veja o spam) e volte para cá. Este aviso some sozinho.</small></span><b>Reenviar</b></button></li>` : ''}
    ${Object.entries(NOME_PROVEDOR).filter(([id]) => !c.conectadas.includes(id)).map(([id, nome]) => html`<li><button type="button" class="per-linha" data-conectar="${id}">${SIMBOLO[id]}<span>Entrar com ${nome}</span><b>Conectar</b>${icone('seta', 16)}</button></li>`)}`;
}

const linha = (attr, id, rotulo, v, extra = '') => html`
  <li><button type="button" class="per-linha" data-${attr}="${id}">${extra}<span>${rotulo}</span><b>${v}</b>${icone('seta', 16)}</button></li>`;

const valorTexto = (d, v) => (d.tipo === 'fretadoPct' ? `${nHoras(v)}%` : valor(v));

function blocoDescontos(dados, hoje) {
  const lista = descontosDoPerfil(dados.perfil, dados.configHolerite, hoje.getFullYear(), hoje.getMonth());
  return html`
  <section class="per-bloco" data-descontos>
    <header class="ini-secao__topo"><h2>Descontos de todo mês</h2>
      <button type="button" class="ini-mais" data-desconto="">${icone('mais', 14)}<span class="rot">Desconto</span></button></header>
    ${lista.length ? html`<ul class="per-lista">${lista.map((d) => {
      const agora = valorDoDesconto(d, hoje.getFullYear(), hoje.getMonth());
      const depois = d.valores.find((v) => v.desde > chaveISO(hoje.getFullYear(), hoje.getMonth()));
      const nota = depois ? (depois.valor > 0 ? html`${valorTexto(d, depois.valor)} em ${mesPorExtenso(depois.desde)}` : `Termina em ${mesPorExtenso(depois.desde)}`) : agora > 0 ? '' : `Encerrado em ${mesPorExtenso(d.valores.at(-1).desde)}`;
      return html`<li><button type="button" class="per-linha ${agora > 0 || depois ? '' : 'per-linha--fim'}" data-desconto="${d.id}"><span>${d.nome || TIPOS_DESCONTO[d.tipo]}${nota ? html`<small>${nota}</small>` : ''}</span><b>${agora > 0 ? valorTexto(d, agora) : '–'}</b>${icone('seta', 16)}</button></li>`;
    })}</ul>` : html`<p class="per-vazio">Convênio, fretado, pensão ou outro valor que sai todo mês.</p>`}
  </section>`;
}

/** Cada regime que já valeu, do mais novo para o mais antigo. O que passou não muda mais. */
function blocoHistorico(dados, hoje) {
  const fases = fasesDe(dados.perfil);
  if (!fases.length) return '';
  const inicio = inicioDaAtual(dados.perfil);
  const agora = hoje.getFullYear() * 12 + hoje.getMonth();
  const futuro = indiceDoMes(inicio) > agora;
  const valendo = fases.findIndex((f) => agora <= indiceDoMes(f.ate)); // -1: a atual
  const quando = (i) => (valendo < 0 || i < valendo ? '' : i === valendo ? 'Agora' : 'Em breve');
  return html`
  <section class="per-bloco">
    <header class="ini-secao__topo"><h2>Histórico de trabalho</h2></header>
    <ul class="per-lista">
      <li class="per-linha"><span>${nomeRegime(dados.perfil)}<small>${futuro ? 'Começa em' : 'Desde'} ${mesPorExtenso(inicio)}</small></span><b class="per-quando">${futuro ? 'Em breve' : 'Agora'}</b></li>
      ${fases.map((f, i) => html`<li><button type="button" class="per-linha" data-fase="${i}"><span>${nomeRegime(f.perfil)}<small>${i ? `De ${mesPorExtenso(mesISO(indiceDoMes(fases[i - 1].ate) + 1))} até` : 'Até'} ${mesPorExtenso(f.ate)}</small></span><b class="per-quando">${quando(i)}</b>${icone('seta', 16)}</button></li>`).reverse()}
    </ul>
  </section>`;
}

export function telaPerfil(todos, hoje = new Date()) {
  const dados = dadosAtuais(todos), quando = momentoDaAtual(todos.perfil, hoje);
  const c = dados.conta || { conectadas: [] };
  return html`
  <section class="extrato perfil">
    <header class="extrato__topo"><h1 class="extrato__titulo">Perfil</h1></header>
    <button type="button" class="per-pessoa" data-pessoa>
      ${avatar(dados, 'avatar--g')}
      <span><b>${nomeDaPessoa(dados)}</b><small>${c.email}</small><small class="per-editar">Editar nome e foto</small></span>${icone('seta', 18)}
    </button>
    ${dados.perfil.norte?.guia ? (faltaPin() ? html`
    <div class="per-guia"><p>Falta só criar o seu PIN.</p>
      <button type="button" class="botao botao--branco botao--p" data-criar-pin><span class="rot">Criar PIN</span></button>
      <button type="button" class="botao botao--fantasma botao--p" data-sem-pin><span class="rot">Não mostrar de novo</span></button></div>` : '') : html`
    <div class="per-guia"><p>${salarioVigente(dados.perfil, quando.getFullYear(), quando.getMonth()) > 0 ? 'Confira seus dados em um minuto para os cálculos saírem certos.' : 'Preencha o básico e o Vard calcula o que cai em cada mês.'}</p>
      <button type="button" class="botao botao--branco botao--p" data-guia><span class="rot">Começar</span></button></div>`}
    <div class="col"><section class="per-bloco">
      <header class="ini-secao__topo"><h2>Trabalho</h2></header>
      <ul class="per-lista">${resumos(dados, quando).map(([id, r, v]) => linha('folha', id, r, v))}</ul>
    </section>
    </div><div class="col col--b">${ehPJ(dados.perfil) ? '' : blocoDescontos(dados, quando)}
    ${blocoHistorico(todos, hoje)}
    <section class="per-bloco">
      <header class="ini-secao__topo"><h2>Você entrou com</h2></header>
      <ul class="per-lista">${acessos(c)}</ul>
    </section>
    ${linhaDoAceite(dados)}
    <ul class="per-lista per-ajustes"><li><a class="per-linha" href="#/ajustes">${icone('ajustes', 20)}<span>Ajustes do app<small>Tema, segurança, assistente e notificações</small></span>${icone('seta', 16)}</a></li></ul>
    <button type="button" class="botao botao--fantasma per-sair" data-sair-conta>${icone('sair', 18)}<span class="rot">Sair da conta</span></button></div>
  </section>`;
}

// ---------- Folhas ----------

/** Opções grandes, uma embaixo da outra, com uma frase cada. */
const escolhas = (nome, rotulo, opcoes, atual) => html`<div class="per-regimes" role="radiogroup" aria-label="${rotulo}">${opcoes.map(([v, t, s]) => html`
  <label class="per-regime"><input type="radio" name="${nome}" value="${v}" ${v === atual ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span><i aria-hidden="true">${icone('pagar', 16)}</i></label>`)}</div>`;

/** Mudou de regime de verdade: escolhe o mês, e o que veio antes fica guardado. */
function blocoTroca(d) {
  if (!temHistorico(d)) return '';
  const hoje = new Date(), minimo = primeiraTroca({ norte: d.perfilNorte }); // `d.perfil` é só a fase atual
  const agora = hoje.getFullYear() * 12 + hoje.getMonth();
  const de = Math.max(agora - 12, minimo ? indiceDoMes(minimo) : 0);
  const meses = Array.from({ length: Math.max(7, agora + 7 - de) }, (_, i) => mesISO(de + i)).map((m) => [m, mesPorExtenso(m)]);
  const opcoes = minimo ? meses : [...meses, ['sempre', 'Sempre foi assim (marquei errado)']];
  return html`<div class="per-troca" data-se-troca data-era="${ehPJ(d.perfil) ? 'PJ' : 'CLT'}" hidden>
    ${campoLista('desdeRegime', ehPJ(d.perfil) ? 'O primeiro salário cai em' : 'Começo a receber como PJ em', opcoes, mesISO(Math.max(agora + 1, de)))}
    <p class="sal-previa" data-nota-troca role="status"></p></div>`;
}
/** O que acontece com cada parte, para o mês escolhido. */
function notaDaTroca(era, desde, lancamentos) {
  if (desde === 'sempre') return 'Corrige o regime em todos os meses, sem guardar histórico.';
  const antes = mesPorExtenso(mesISO(indiceDoMes(desde) - 1));
  const depois = lancamentos.filter((l) => l.recebimento && l.recebimento !== 'outro' && !l.pago && lerDataBR(l.vencimento) >= new Date(Number(desde.slice(0, 4)), Number(desde.slice(5)) - 1, 1));
  const aviso = depois.length ? ` No extrato já há ${depois.length === 1 ? 'uma entrada lançada' : `${depois.length} entradas lançadas`} depois disso (${[...new Set(depois.map((l) => l.descricao))].join(', ')}): apague se não for cair.` : '';
  return (era === 'PJ'
    ? `Até ${antes} fica tudo como está, com o que você recebeu como PJ. De ${mesPorExtenso(desde)} em diante o Vard calcula salário, vale, férias e 13º.`
    : `Até ${antes} fica tudo como está: salário, vale, férias, 13º e o que você ajustou no Simulador. De ${mesPorExtenso(desde)} em diante vale o jeito do PJ. O acerto da saída da empresa você lança como entrada quando cair.`) + aviso;
}

const FOLHAS = {
  regime: (d, _h, op) => folhaForm('regime', 'Como você trabalha?', html`${escolhas('regime', 'Como você trabalha', REGIMES, !jaEscolheu(d.perfil) ? null : ehPJ(d.perfil) ? 'PJ' : 'CLT')}${blocoTroca(d)}`,
  { ...op, intro: op.guia ? 'As próximas perguntas dependem desta.' : '' }),
  salario: (d, hoje, op) => {
    const atual = salarioVigente(d.perfil, hoje.getFullYear(), hoje.getMonth());
    const futuro = (d.perfil.norte?.reajustes || []).find((r) => r.desde > mesSeguinteISO());
    return folhaForm('salario', 'Salário bruto', html`
      ${ehHorista(d.perfil) ? campoMoeda('valorHora', 'Valor da hora, sem descontos', atual / horasNoMes(d.perfil.horas, hoje.getFullYear(), hoje.getMonth()), { direto: op.guia }) : campoMoeda('salario', 'Valor por mês, sem descontos', atual, { direto: op.guia })}
      ${atual > 0 && !op.guia ? aPartirDe(op.inicio, 'Vale a partir do pagamento de') : ''}`, { ...op, intro: futuro ? html`Já tem um reajuste marcado: ${valor(futuro.valor)} em ${mesPorExtenso(futuro.desde)}.` : '' });
  },
  // PJ não tem dia do salário: quem fecha negócios lança cada um; o contrato fixo se repete.
  ganhos: (d, hoje, op) => {
    const n = d.perfil.norte || {}, atual = salarioVigente(d.perfil, hoje.getFullYear(), hoje.getMonth());
    const como = n.recebePJ || (op.guia || !(atual > 0) ? 'variado' : 'fixo');
    return folhaForm('ganhos', 'Como você recebe?', html`
      ${escolhas('recebePJ', 'Como você recebe', RECEBE, como)}
      <div data-se-variado ${como === 'variado' ? '' : 'hidden'}>${campoMoeda('mediaPJ', 'Média por mês (opcional)', paraNumero(n.mediaPJ), { direto: op.guia, dica: 'Só para prever os próximos meses. O que vale é cada recebimento que você lançar.' })}</div>
      <div class="sal-grupo" data-se-fixo ${como === 'fixo' ? '' : 'hidden'}>
        ${campoMoeda('salario', 'Valor por mês', atual, { direto: op.guia })}
        ${campoLista('diaSalario', 'Cai na conta', [[0, '5º dia útil'], ...DIAS], n.diaSalario || 0)}
      </div>`, op);
  },
  profissao: (d, _h, op) => folhaForm('profissao', 'Profissão', html`
    ${campoTexto('profissao', 'O que você faz (opcional)', d.perfil.norte?.profissao, 'Fotografia, aulas, entregas')}`, { ...op, intro: 'Ajuda o assistente a entender o seu trabalho: vai no resumo que a IA lê. Sem ela, nada muda no app.' }),
  contrato: (d, _h, op) => {
    const p = d.perfil, h = String(paraNumero(p.horas) || 220);
    const jornadas = JORNADAS.some(([v]) => v === h) ? JORNADAS : [[h, `${nHoras(p.horas)} horas por mês`], ...JORNADAS];
    const agora = new Date();
    return folhaForm('contrato', 'Contrato', html`
      ${campoLista('horas', 'Jornada', jornadas, h, `No tempo integral, a lei divide o salário por ${horasNoMes(220, agora.getFullYear(), agora.getMonth())} horas hoje (42 h por semana) e por 200 a partir de dezembro de 2027 (40 h).`)}
      <label class="campo"><span>Entrou na empresa em (opcional)</span><input type="date" name="admissao" value="${p.norte?.admissao || ''}"></label>
      ${campoLista('cidade', 'Cidade em que trabalha', CIDADES.map((c) => [c, c.replace(' - SP', '')]), p.cidade || CIDADES[0], 'Os feriados dela contam no descanso das horas extras.')}`, op);
  },
  pagamento: (d, _h, op) => folhaForm('pagamento', 'Dia do salário', html`
    ${campoLista('diaSalario', 'Cai na conta', [[0, '5º dia útil'], ...DIAS], d.perfil.norte?.diaSalario || 0, 'Se cair em domingo ou feriado, conta o dia útil anterior.')}`, op),
  vale: (d, _h, op) => {
    const p = d.perfil, n = p.norte || {}, sim = p.temVale !== 'Não', fixo = n.tipoVale === 'valor';
    // no passo a passo nada vem marcado: quem escolhe se tem vale é a pessoa
    const perguntar = op.guia && !n.tipoVale && !n.guia;
    return folhaForm('vale', 'Vale (adiantamento)', html`
      ${perguntar ? escolhas('temVale', 'Recebe vale', [['Sim', 'Recebo vale', 'Parte do salário cai antes, sem descontos.'], ['Não', 'Não recebo', 'O salário cai todo de uma vez.']], null)
    : interruptor('temVale', 'Recebo vale', sim, 'Parte do salário que cai antes, sem descontos')}
      <div class="sal-grupo" data-se-vale ${sim && !perguntar ? '' : 'hidden'}>
        ${campoSegmento('Quanto', 'tipoVale', [['pct', '% do salário'], ['valor', 'Valor fixo']], fixo ? 'valor' : 'pct')}
        <div data-vale-pct ${fixo ? 'hidden' : ''}>${campoNumero('pctVale', 'Percentual', n.pctVale || PCT_VALE_PADRAO, '% do bruto')}</div>
        <div data-vale-valor ${fixo ? '' : 'hidden'}>${campoMoeda('valorVale', 'Valor por mês', paraNumero(n.valorVale), { direto: op.guia })}</div>
        ${campoLista('diaVale', 'Cai na conta', DIAS, diaMarcadoDoVale(p))}
        ${campoLista('valeFerias', 'No mês em que sai de férias', [['quinze', 'Só se trabalhar 15 dias ou mais'], ['proporcional', 'Sempre, pelos dias trabalhados']], n.valeFerias || 'quinze', 'Cada empresa tem sua regra.')}
      </div>`, op);
  },
  adicionais: (d, _h, op) => {
    const n = d.perfil.norte || {}, a = n.adicionais || {}, no = a.noturno || {};
    return folhaForm('adicionais', 'Adicionais', html`
      ${interruptor('noturno', 'Noturno', !!a.noturno, 'Trabalho entre 22h e 5h')}
      <div class="sal-grupo per-sub" data-se-noturno ${a.noturno ? '' : 'hidden'}>
        <div class="duas">${campoLista('entrada', 'Entrada', HORAS, no.entrada || '22:00')}${campoLista('saida', 'Saída', HORAS, no.saida || '06:00')}</div>
        <div class="duas">${campoLista('intervalo', 'Pausa na noite', [[0, 'Sem pausa'], [30, '30 min'], [60, '1 hora']], no.intervalo ?? 60)}${campoLista('pctNoite', 'Adicional', [20, 25, 30, 35, 40, 50].map((v) => [v, `${v}%`]), no.pct || 20)}</div>
        <div class="duas">${campoLista('escalaNoite', 'Escala', [['5x2', 'Segunda a sexta'], ['12x36', '12x36']], no.escala || '5x2')}${campoLista('horaNoite', 'Hora da noite', [['reduzida', '52min30 (lei)'], ['cheia', '60 min (convenção)']], no.reduzida === false ? 'cheia' : 'reduzida')}</div>
        <p class="suave pequeno" data-horas-noite></p>
      </div>
      ${interruptor('periculosidade', 'Periculosidade', !!a.periculosidade, '30% do salário')}
      ${campoLista('insalubridade', 'Insalubridade', [[0, 'Não recebo'], [10, 'Grau mínimo, 10%'], [20, 'Grau médio, 20%'], [40, 'Grau máximo, 40%']], a.insalubridade || 0, DICA_INSALUBRIDADE)}
      <div data-se-insalubre ${a.insalubridade ? '' : 'hidden'}>${campoLista('baseIns', 'Calculada sobre', [['minimo', 'Salário mínimo (lei)'], ['salario', 'Meu salário (convenção)']], a.baseIns || 'minimo')}</div>
      ${campoNumero('tempo', 'Tempo de serviço', a.tempo, '% do salário', { dica: 'Anuênio ou triênio, se a sua convenção paga.' })}`, op);
  },
  regras: (d, _h, op) => {
    const n = d.perfil.norte || {}, r = n.regras || {}, [a, b, c] = faixasExtra(d.perfil);
    return folhaForm('regras', 'Regras da empresa', html`
      ${campoSegmento('Seu salário é combinado', 'recebe', [['mes', 'Por mês'], ['hora', 'Por hora']], r.recebe === 'hora' ? 'hora' : 'mes')}
      <p class="suave pequeno">Por hora, o valor muda com os dias do mês. Olhe a linha do salário no holerite: se traz um número de horas diferente a cada mês, é por hora.</p>
      ${interruptor('comissao', 'Ganho comissão', !!r.comissao, 'Ela também entra no descanso, nas férias e no 13º')}
      <div class="sal-grupo per-sub" data-se-comissao ${r.comissao ? '' : 'hidden'}>${campoMoeda('comissaoMes', 'Quanto costuma dar por mês', comissaoPadrao(d.perfil), { dica: 'Serve de previsão. Em cada mês você troca pelo valor certo.' })}</div>
      <h3 class="ini-sub">Horas extras</h3>
      <div class="duas">${campoLista('pct50', 'Em dia comum', percentuais([50, 55, 60, 65, 70, 75, 80, 90, 100], a.pct), a.pct)}${campoLista('pct100', 'Domingo e feriado', percentuais([100, 110, 120, 130, 150, 200], b.pct), b.pct)}</div>
      ${campoLista('pct3', 'Mais algum percentual', [[0, 'Não tem'], ...percentuais([60, 70, 75, 80, 90, 100, 120, 150], c?.pct || 60)], c?.pct || 0, 'No holerite aparece junto do nome, como “Hora extra 60%”. Também está na convenção coletiva.')}
      ${campoLista('dsr', 'Descanso (DSR) sobre o que você ganha a mais', [[n.dsr === 'sexto' ? 'sexto' : '', 'Um sexto (regra atual)'], ['dias', 'Pelos domingos e feriados do mês']], n.dsr || '', 'Procure “DSR” ou “Reflexo” no holerite. Se for a hora extra dividida por 6, é um sexto.')}`,
    { ...op, intro: 'Já vem com o que manda a lei. Mude só o que for diferente no seu holerite; na dúvida, deixe como está ou pergunte ao RH.' });
  },
  dependentes: (d, _h, op) => folhaForm('dependentes', 'Dependentes', html`
    ${campoLista('dependentes', 'No seu Imposto de Renda', Array.from({ length: 11 }, (_, i) => [i, i ? String(i) : 'Nenhum']), parseInt(d.perfil.dependentes, 10) || 0, 'Filhos, cônjuge e outros que a empresa já tem no cadastro. A pensão alimentícia fica nos descontos.')}`, op),
  tom: (_d, _h, op) => folhaForm('tom', 'Seu assistente', html`
    ${campoSegmento('Como ele deve falar com você', 'tom', Object.entries(TONS), tomAtual())}
    <p class="suave pequeno">O Sincerão zoa e fala palavrão. Dá para trocar depois em Ajustes.</p>`, op),
  pin: (_d, _h, op) => folhaForm('pin', 'Crie seu PIN', html`
    <p>São ${TAMANHO} números para confirmar o que é importante, como apagar a conta.</p>
    <p class="suave pequeno">Ele fica só neste aparelho. Se quiser que o Vard também peça o PIN para abrir, ligue em Ajustes.</p>
    <button type="button" class="botao botao--vidro" data-pular-pin><span class="rot">Pular</span></button>`, { ...op, botao: 'Criar PIN' }),
};
const DICA_INSALUBRIDADE = 'Calculada sobre o salário mínimo.';
// O regime vem primeiro: é ele que decide o resto.
const PASSOS = ['regime', 'salario', 'contrato', 'pagamento', 'vale', 'adicionais', 'dependentes', 'tom'];
const PASSOS_PJ = ['regime', 'ganhos', 'tom'];
/** Quem acabou de trocar de regime já disse qual é, e o tom do assistente não mudou. */
const passosDaPessoa = (p) => { const l = ehPJ(p) ? PASSOS_PJ : PASSOS; return fasesDe(p).length ? l.filter((x) => x !== 'regime' && x !== 'tom') : l; };

function folhaDesconto(d, lista, hoje, inicio) {
  const novo = !d;
  const usados = new Set(lista.map((x) => x.tipo));
  const tipos = Object.entries(TIPOS_DESCONTO).filter(([t]) => t === 'outro' || !usados.has(t));
  const tipo = d?.tipo || tipos[0][0];
  const agora = d ? valorDoDesconto(d, hoje.getFullYear(), hoje.getMonth()) || d.valores.at(-1).valor : 0;
  const historia = d?.valores.filter((v) => v.desde !== '0000-01') || [];
  return folhaForm('desconto', novo ? 'Novo desconto' : d.nome || TIPOS_DESCONTO[d.tipo], html`
    <input type="hidden" name="id" value="${d?.id || ''}">
    ${novo ? campoLista('tipo', 'Qual', tipos, tipo) : html`<input type="hidden" name="tipo" value="${d.tipo}">`}
    <div data-se-outro ${tipo === 'outro' ? '' : 'hidden'}>${campoTexto('nome', 'Nome', d?.tipo === 'outro' ? d.nome : '', 'Farmácia')}</div>
    <div data-se-valor ${tipo === 'fretadoPct' ? 'hidden' : ''}>${campoMoeda('valor', 'Valor por mês', tipo === 'fretadoPct' ? 0 : agora)}</div>
    <div data-se-pct ${tipo === 'fretadoPct' ? '' : 'hidden'}>${campoNumero('pct', 'Percentual do salário', tipo === 'fretadoPct' ? agora : 0, '%', { dica: `A lei permite até ${FRETADO_MAXIMO}%.` })}</div>
    ${aPartirDe(inicio, 'Vale a partir de', 24)}
    ${historia.length ? html`<ul class="per-historia">${historia.map((v) => html`<li><span>${mesPorExtenso(v.desde)}</span><b>${v.valor > 0 ? valorTexto(d, v.valor) : 'Encerrado'}</b></li>`)}</ul>` : ''}`,
  { rodape: novo ? '' : html`<button type="button" class="botao botao--fantasma botao--perigo" data-encerrar="${d.id}"><span class="rot">Encerrar a partir do mês escolhido</span></button>`,
    intro: novo ? '' : 'O valor novo vale do mês escolhido em diante. O que já passou não muda.' });
}

/** Como era o trabalho numa fase que acabou: só para ver. A última troca pode ser desfeita. */
function folhaFase(dados, i) {
  const fases = fasesDe(dados.perfil), f = fases[i];
  const fim = indiceDoMes(f.ate), quando = new Date(Math.floor(fim / 12), fim % 12, 1);
  const d = dadosEm(dados, quando.getFullYear(), quando.getMonth());
  const descontos = ehPJ(d.perfil) ? [] : descontosDoPerfil(d.perfil, d.configHolerite, quando.getFullYear(), quando.getMonth())
    .map((x) => [x.nome || TIPOS_DESCONTO[x.tipo], valorDoDesconto(x, quando.getFullYear(), quando.getMonth()), x]).filter(([, v]) => v > 0);
  return html`
  ${topoFolha(nomeRegime(d.perfil))}
  <p class="suave">Até ${mesPorExtenso(f.ate)}. O que valia nesta época continua valendo nos meses dela.</p>
  <ul class="per-lista per-fase">${resumos(d, quando).filter(([id]) => id !== 'regime').map(([, r, v]) => html`<li class="per-linha"><span>${r}</span><b>${v}</b></li>`)}
    ${descontos.map(([nome, v, x]) => html`<li class="per-linha"><span>${nome}</span><b>${valorTexto(x, v)}</b></li>`)}</ul>
  <div class="folha__acoes">
    <button type="button" class="botao botao--branco" data-ver-fase="${fim}">${icone('dinheiro', 18)}<span class="rot">Ver no Simulador</span></button>
    ${i === fases.length - 1 ? html`<button type="button" class="botao botao--fantasma" data-desfazer>${icone('repetir', 16)}<span class="rot">Desfazer a mudança para ${ehPJ(dados.perfil) ? 'PJ' : 'CLT'}</span></button>` : ''}
  </div>`;
}
const confirmarDesfazer = (dados) => html`
  ${topoFolha(`Voltar para ${ehPJ(fasesDe(dados.perfil).at(-1).perfil) ? 'PJ' : 'CLT'}?`)}
  <p class="suave">O período ${ehPJ(dados.perfil) ? 'como PJ' : 'como CLT'} sai do Perfil e do Simulador, com o que você preencheu nele. O anterior volta como estava. Seus lançamentos não mudam.</p>
  <div class="folha__acoes"><button type="button" class="botao botao--branco" data-confirmar-desfazer><span class="rot">Desfazer a mudança</span></button></div>`;

const folhaPessoa = (dados) => folhaForm('pessoa', 'Você', html`
  <div class="per-foto">${fotoDaPessoa(dados) ? html`<button type="button" class="per-foto__ver" data-ver-foto aria-label="Ver foto">${avatar(dados, 'avatar--gg')}</button>` : avatar(dados, 'avatar--gg')}
    <div class="per-foto__acoes">
      ${fotoDaPessoa(dados) ? html`<button type="button" class="botao botao--vidro botao--p" data-ver-foto>${icone('olho', 18)}<span class="rot">Ver foto</span></button>` : ''}
      <button type="button" class="botao botao--vidro botao--p" data-foto>${icone('camera', 18)}<span class="rot">Trocar foto</span></button></div>
    ${dados.perfil.norte?.foto ? html`<button type="button" class="botao botao--fantasma" data-tirar-foto>${dados.conta?.foto ? 'Usar a foto do Google' : 'Tirar foto'}</button>` : ''}</div>
  ${campoTexto('nome', 'Nome completo', nomeDaPessoa(dados), 'Seu nome completo')}
  <p class="suave pequeno">No alto do app aparece só o primeiro nome.</p>`);

// ---------- Interação ----------

/**
 * As duas não se somam (CLT, art. 193): com periculosidade, a insalubridade fica
 * no mesmo lugar, desligada e em "Não recebo"; sem ela, volta ao que estava marcado.
 * A dica troca de texto, sempre com uma linha, para a folha não mudar de altura.
 */
function acertarInsalubridade(lista, comPericulosidade) {
  if (lista.disabled === comPericulosidade) return;
  if (comPericulosidade) { lista.dataset.antes = lista.value; lista.value = '0'; } else lista.value = lista.dataset.antes || '0';
  lista.disabled = comPericulosidade;
  lista.closest('.campo').querySelector('small').textContent = comPericulosidade ? 'Não acumula com a periculosidade.' : DICA_INSALUBRIDADE;
}

const respostaDoVale = (form) => (form.querySelector('[type=radio][name=temVale]') ? form.querySelector('[name=temVale]:checked')?.value || null : form.elements.temVale.checked ? 'Sim' : 'Não');

/** Lê a folha e devolve só os campos que ela tem, no formato de salvarTrabalho. */
function lerFolha(id, form, perfil = {}) {
  const el = form.elements;
  const v = (n) => el[n]?.value;
  const marcado = (n) => form.querySelector(`[name=${n}]:checked`)?.value;
  switch (id) {
    case 'salario': {
      if (!el.valorHora) return { salario: paraNumero(v('salario')) };
      const hoje = new Date();
      return { salario: arredondar(paraNumero(v('valorHora')) * horasNoMes(perfil.horas, hoje.getFullYear(), hoje.getMonth())) };
    }
    case 'regime': return { regime: marcado('regime'), regimeEscolhido: true };
    case 'ganhos': return marcado('recebePJ') === 'fixo'
      ? { recebePJ: 'fixo', salario: paraNumero(v('salario')), diaSalario: Number(v('diaSalario')) }
      : { recebePJ: 'variado', mediaPJ: paraNumero(v('mediaPJ')) };
    case 'profissao': return { profissao: v('profissao').trim().slice(0, 40) };
    case 'contrato': return { horas: v('horas'), admissao: v('admissao'), cidade: v('cidade') };
    case 'pagamento': return { diaSalario: Number(v('diaSalario')) };
    case 'vale': return {
      temVale: respostaDoVale(form), tipoVale: marcado('tipoVale'), pctVale: Math.min(100, paraNumero(v('pctVale'))) || PCT_VALE_PADRAO,
      valorVale: paraNumero(v('valorVale')), diaVale: Number(v('diaVale')), valeFerias: v('valeFerias'),
    };
    case 'regras': return {
      dsr: v('dsr'),
      regras: {
        recebe: marcado('recebe'), comissao: el.comissao.checked, comissaoMes: paraNumero(v('comissaoMes')),
        pct50: Number(v('pct50')), pct100: Number(v('pct100')), pct3: Number(v('pct3')),
      },
    };
    case 'adicionais': return {
      adicionais: {
        periculosidade: el.periculosidade.checked,
        insalubridade: el.periculosidade.checked ? 0 : Number(v('insalubridade')),
        baseIns: v('baseIns'), tempo: Math.min(100, paraNumero(v('tempo'))),
        noturno: el.noturno.checked ? { entrada: v('entrada'), saida: v('saida'), intervalo: Number(v('intervalo')), pct: Number(v('pctNoite')), escala: v('escalaNoite'), reduzida: v('horaNoite') !== 'cheia' } : null,
      },
    };
    case 'dependentes': return { dependentes: v('dependentes') };
    case 'tom': escolherTom(marcado('tom')); return {};
    default: return {};
  }
}

let regrasPedidas = false;
/** Vai ao Perfil já com as regras da empresa abertas (vindo do simulador). */
export function abrirRegrasNoPerfil() { regrasPedidas = true; location.hash = '#/perfil'; }

/** Com qual texto a pessoa concordou e quando. */
function linhaDoAceite(dados) {
  const t = aceiteDe(dados);
  if (!t?.versao || !t.em) return '';
  const [a, m, d] = String(t.versao).split('-');
  const quando = new Date(t.em);
  return html`<ul class="per-lista"><li><a class="per-linha per-aceite" href="#/termos"><span>Termos e Privacidade<small>Você aceitou a versão de ${d}/${m}/${a} em ${quando.toLocaleDateString('pt-BR')} às ${quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></span>${icone('seta', 16)}</a></li></ul>`;
}

export function montarPerfil(alvo, dados, { aoMudar, abrirGuia = false } = {}) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let folha = null;
  /** A fase que o Perfil edita: a atual, ou a que está marcada para começar. */
  const atual = () => dadosAtuais(dados);
  const quando = () => momentoDaAtual(dados.perfil);
  const inicio = () => inicioDaAtual(dados.perfil);
  let passo = null; // passo a passo em andamento: índice, ou null
  let pedePin = false; // decidido ao começar: o PIN criado no fim não muda a conta dos passos
  const passosAgora = (p = dados.perfil) => { const l = passosDaPessoa(p); return pedePin && !fasesDe(p).length ? [...l, 'pin'] : l; };
  const renderizar = () => { montar(raiz, telaPerfil(dados, new Date())); aoMudar?.(); };

  async function gravar(campos, mensagem) {
    try { await gravarRaiz(dados, campos); if (mensagem) avisar(mensagem, 'sucesso'); return true; } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      return false;
    }
  }
  /** Junta os meses já ajustados, refeitos com o que mudou, aos campos a gravar. */
  function comMesesRefeitos(campos, desde) {
    const [a, m] = desde.split('-').map(Number);
    const ctx = { ...atual(), ...campos, perfil: { ...dados.perfil, ...(campos.perfil || {}), norte: campos.perfilNorte } };
    return juntarNaAtual(dados, Object.keys(ctx.configHolerite).length ? { ...campos, ...recalcularSalvos(ctx, a, m - 1) } : campos);
  }

  function acertar(form) {
    const el = form.elements;
    const mostrar = (sel, sim) => { const x = form.querySelector(sel); if (x) x.hidden = !sim; };
    if (el.recebePJ) {
      const fixo = form.querySelector('[name=recebePJ]:checked').value === 'fixo';
      mostrar('[data-se-variado]', !fixo); mostrar('[data-se-fixo]', fixo);
    }
    const troca = form.querySelector('[data-se-troca]');
    if (troca) {
      const mudou = form.querySelector('[name=regime]:checked')?.value !== troca.dataset.era;
      troca.hidden = !mudou;
      troca.querySelector('[data-nota-troca]').textContent = notaDaTroca(troca.dataset.era, el.desdeRegime.value, dados.lancamentos);
    }
    if (el.temVale) {
      mostrar('[data-se-vale]', respostaDoVale(form) === 'Sim');
      const fixo = form.querySelector('[name=tipoVale]:checked').value === 'valor';
      mostrar('[data-vale-pct]', !fixo); mostrar('[data-vale-valor]', fixo);
    }
    if (el.noturno) {
      mostrar('[data-se-noturno]', el.noturno.checked);
      acertarInsalubridade(el.insalubridade, el.periculosidade.checked);
      // Com periculosidade ela fica desligada no lugar, para a folha não mudar de altura.
      mostrar('[data-se-insalubre]', (el.insalubridade.disabled ? el.insalubridade.dataset.antes || '0' : el.insalubridade.value) !== '0');
      el.baseIns.disabled = el.insalubridade.disabled;
      const reduzida = el.horaNoite.value !== 'cheia';
      const h = horasNoturnasPorDia({ entrada: el.entrada.value, saida: el.saida.value, intervalo: el.intervalo.value, escala: el.escalaNoite.value, reduzida });
      form.querySelector('[data-horas-noite]').textContent = h ? `São ${nHoras(h)} horas noturnas por dia${reduzida ? ': cada 52min30 conta como uma hora' : ''}.` : 'Este horário não tem horas noturnas.';
    }
    if (form.dataset.formFolha === 'regras') mostrar('[data-se-comissao]', el.comissao.checked);
    if (form.dataset.formFolha === 'desconto') {
      const t = el.tipo.value;
      mostrar('[data-se-outro]', t === 'outro'); mostrar('[data-se-pct]', t === 'fretadoPct'); mostrar('[data-se-valor]', t !== 'fretadoPct');
    }
  }

  function abrir(conteudo, rotulo) {
    if (folha && document.body.contains(folha.el)) folha.trocar(conteudo);
    else {
      folha = abrirFolha(conteudo, { rotulo, aoClicar: aoClicarFolha, aoFechar: () => {
        const noGuia = passo !== null, noFim = noGuia && passo === passosAgora().length - 1;
        folha = null; passo = null;
        if (noFim) contar('config.fim');
        if (noGuia && raiz.isConnected) renderizar(); // a tela de trás só se redesenha no fim do passo a passo
        if (noFim) destacarDescontos();
      } });
      folha.corpo.addEventListener('input', (e) => { formatarDigitacao(e.target); acertar(e.target.form); });
      aoTocar(folha.corpo, (el) => el.closest('[data-foto]'), (_, comDedo) => escolherArquivos(aoTrocarFoto, { titulo: 'Trocar foto', menu: comDedo || matchMedia('(pointer: coarse)').matches }));
      folha.corpo.addEventListener('submit', aoEnviar);
    }
    const form = folha.corpo.querySelector('form');
    if (form) acertar(form);
  }

  /**
   * Passo do tutorial: o fundo fica escuro o tempo todo (sem piscar), o conteúdo
   * entra deslizando e a altura da folha acompanha, sem pulo.
   */
  function abrirPasso(i, lado = 1) {
    if (passo === null) { pedePin = !temPin(); contar('config.inicio'); }
    const passos = passosAgora();
    passo = i;
    if (passos[i] === 'pin') marcarFaltaPin(true);
    const caixa = folha && document.body.contains(folha.el) ? folha.el.querySelector('.folha') : null;
    const antes = caixa?.offsetHeight;
    abrir(FOLHAS[passos[i]](atual(), quando(), { guia: true, botao: i === passos.length - 1 ? 'Concluir' : 'Continuar' }), 'Seus dados');
    if (passos.length > 1) folha.corpo.querySelector('form').insertAdjacentHTML('afterbegin', html`<div class="per-passos" role="img" aria-label="Passo ${i + 1} de ${passos.length}">${passos.map((_, k) => html`<i class="${k <= i ? 'ok' : ''}"></i>`)}</div>`.__html);
    folha.aoVoltar(i > 0 ? () => abrirPasso(i - 1, -1) : null);
    folha.el.classList.add('folha-fundo--passos');
    const folhaEl = folha.el.querySelector('.folha');
    if (antes && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const tempo = { duration: 280, easing: 'cubic-bezier(.22, .9, .28, 1)' };
      const depois = folhaEl.offsetHeight;
      // crescendo, a folha fica por um instante menor que o conteúdo: sem isto a barra de rolagem aparecia e sumia, e a largura pulava
      if (folhaEl.scrollHeight <= folhaEl.clientHeight) folhaEl.style.overflowY = 'hidden';
      const cresce = folhaEl.animate([{ height: `${antes}px` }, { height: `${depois}px` }], tempo);
      cresce.finished.catch(() => {}).then(() => { if (folhaEl.getAnimations().every((x) => x === cresce || x.playState === 'finished')) folhaEl.style.overflowY = ''; });
      folha.corpo.animate([{ opacity: 0, transform: `translateX(${28 * lado}px)` }, { opacity: 1, transform: 'none' }], tempo);
    }
    // com teclado de verdade, já dá para ir digitando; no celular o teclado só sobe quando a pessoa toca
    if (matchMedia('(pointer: fine)').matches) folha.corpo.querySelector('[data-form-folha=salario] [data-moeda]')?.focus({ preventScroll: true });
  }

  /** Primeira visita: a tela escurece e só o convite (texto e botão) fica em destaque. */
  function convidar() {
    const texto = raiz.querySelector('.per-guia p')?.textContent;
    try { if (!texto || sessionStorage.getItem('norte:foco-guia') || localStorage.getItem('norte:foco-guia')) return; sessionStorage.setItem('norte:foco-guia', '1'); } catch { return; }
    const foco = document.createElement('div');
    foco.className = 'per-foco';
    foco.setAttribute('role', 'dialog');
    foco.setAttribute('aria-modal', 'true');
    foco.setAttribute('aria-label', 'Confira seus dados');
    montar(foco, html`<div class="per-foco__cartao"><p>${texto}</p>
      <button type="button" class="botao botao--branco" data-comecar><span class="rot">Começar</span></button>
      <button type="button" class="botao botao--fantasma" data-depois><span class="rot">Agora não</span></button></div>`);
    const sair = () => { foco.remove(); removeEventListener('hashchange', sair); };
    addEventListener('hashchange', sair);
    foco.addEventListener('click', (e) => {
      if (e.target.closest('[data-comecar]')) { abrirPasso(0); sair(); }
      else if (e.target.closest('[data-depois]')) { try { localStorage.setItem('norte:foco-guia', '1'); } catch { /* sem armazenamento */ } sair(); }
    });
    document.body.append(foco);
    foco.querySelector('[data-comecar]').focus({ preventScroll: true });
  }

  /**
   * Fim do passo a passo na CLT: por uns segundos o resto da tela escurece e "Descontos
   * de todo mês" pulsa, para a pessoa saber que pode preencher ali. Qualquer toque encerra.
   */
  async function destacarDescontos() {
    if (!raiz.isConnected || !dados.perfil.norte?.guia || dados.perfil.norte.descontos?.length) return;
    await new Promise((r) => { setTimeout(r, 200); }); // a janela acaba de sair, e a tela volta a rolar
    const bloco = raiz.querySelector('[data-descontos]');
    if (!bloco) return;
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    bloco.scrollIntoView({ block: 'center', behavior: parado ? 'auto' : 'smooth' });
    const luz = document.createElement('div');
    luz.className = 'per-luz';
    luz.setAttribute('aria-hidden', 'true');
    document.body.append(luz);
    const folga = getComputedStyle(bloco).paddingLeft === '0px' ? 12 : 0; // no celular o bloco não tem cartão
    const seguir = () => {
      if (!luz.isConnected) return;
      if (!bloco.isConnected) { sair(); return; }
      const r = bloco.getBoundingClientRect();
      Object.assign(luz.style, { left: `${r.left - folga}px`, top: `${r.top - folga}px`, width: `${r.width + 2 * folga}px`, height: `${r.height + 2 * folga}px` });
      requestAnimationFrame(seguir);
    };
    const sair = () => { luz.remove(); removeEventListener('pointerdown', sair, true); removeEventListener('keydown', sair, true); };
    luz.addEventListener('animationend', (e) => { if (e.target === luz && !e.pseudoElement) sair(); });
    addEventListener('pointerdown', sair, true);
    addEventListener('keydown', sair, true);
    seguir();
  }

  const pronto = () => (recebeVariado(dados.perfil) ? 'Pronto. Agora é só lançar o que você recebe.' : 'Pronto. O Vard já calculou os seus meses.');
  async function criarPin() {
    if (!await pedirPinNovo()) return false;
    marcarFaltaPin(false);
    return true;
  }

  let trocou = false;
  async function salvarFolha(id, form) {
    const f = lerFolha(id, form, atual().perfil);
    if (id === 'regime' && !f.regime) { avisar('Escolha como você trabalha.', 'erro'); return false; }
    if (id === 'vale' && !f.temVale) { avisar('Escolha se você recebe vale.', 'erro'); return false; }
    const troca = id === 'regime' ? form.querySelector('[data-se-troca]') : null;
    const mes = troca && troca.dataset.era !== f.regime ? form.elements.desdeRegime.value : 'sempre';
    if (mes !== 'sempre') {
      trocou = await gravar(trocarRegime(dados, f.regime, mes), `${f.regime === 'PJ' ? 'PJ' : 'CLT'} a partir de ${mesPorExtenso(mes)}. O que veio antes está guardado.`);
      return trocou;
    }
    // quem passa a ser PJ começa sem valor calculado: o salário da CLT não é o faturamento dele
    if (id === 'regime' && f.regime === 'PJ' && !ehPJ(dados.perfil) && !dados.perfil.norte?.recebePJ) f.recebePJ = 'variado';
    if (id === 'salario' && !(f.salario > 0) && !ganhaComissao(dados.perfil)) { avisar('Digite o valor do salário.', 'erro'); return false; }
    if (f.recebePJ === 'fixo' && !(f.salario > 0)) { avisar('Digite o valor do contrato.', 'erro'); return false; }
    // no passo a passo de uma fase nova, o que se responde vale desde o começo dela
    const desde = form.elements.desde?.value || (passo !== null && inicio()) || [mesSeguinteISO(), inicio() || ''].sort().at(-1);
    const ultimo = passo !== null && passo === passosDaPessoa({ ...dados.perfil, ...f }).length - 1; // o PIN, se vier depois, não é dado da conta
    if (ultimo) f.guia = true;
    const { norte: _n, ...perfilBruto } = dados.perfil;
    const campos = salvarTrabalho({ ...f, nome: nomeDaPessoa(dados) }, { ...atual(), perfilBruto }, desde);
    return gravar(comMesesRefeitos(campos, desde), passo === null ? 'Perfil atualizado.' : passo === passosAgora({ ...dados.perfil, ...f }).length - 1 ? pronto() : '');
  }

  async function salvarDesconto(form, encerrar) {
    const el = form.elements, hoje = quando(), d = atual();
    const lista = descontosDoPerfil(d.perfil, d.configHolerite, hoje.getFullYear(), hoje.getMonth());
    const antes = lista.find((d) => d.id === el.id.value);
    const tipo = el.tipo.value;
    const nome = tipo === 'outro' ? el.nome.value.trim() : TIPOS_DESCONTO[tipo];
    const v = encerrar ? 0 : paraNumero(tipo === 'fretadoPct' ? el.pct.value : el.valor.value);
    if (!encerrar && !(v > 0)) { avisar('Digite o valor do desconto.', 'erro'); return false; }
    if (!nome) { avisar('Dê um nome ao desconto.', 'erro'); el.nome.focus(); return false; }
    if (tipo === 'fretadoPct' && v > FRETADO_MAXIMO) { avisar(`O fretado pode descontar no máximo ${FRETADO_MAXIMO}% do salário.`, 'erro'); el.pct.focus(); return false; }
    const desde = el.desde.value;
    const [a, m] = desde.split('-').map(Number);
    const nova = comDesconto(lista, { id: antes?.id || (tipo === 'outro' ? `d${Date.now()}` : tipo), tipo, nome }, v, desde);
    const campos = aplicarEmDiante({ perfil: d.perfil, perfilNorte: dados.perfilNorte, configHolerite: d.configHolerite }, { descontos: nova }, a, m - 1);
    return gravar(comMesesRefeitos(campos, desde), encerrar ? `${nome} encerrado em ${mesPorExtenso(desde)}.` : `${nome} vale a partir de ${mesPorExtenso(desde)}.`);
  }

  async function aoEnviar(ev) {
    ev.preventDefault();
    const form = ev.target;
    const botao = form.querySelector('[type=submit]');
    const id = form.dataset.formFolha;
    botao.disabled = true;
    if (id === 'pin') { // o teclado do PIN cobre a tela; cancelar volta para cá
      if (await criarPin()) { avisar(pronto(), 'sucesso'); folha?.fechar(); } else botao.disabled = false;
      return;
    }
    // no passo a passo o conteúdo já vai saindo enquanto grava
    const saindo = passo !== null && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? folha.corpo.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-28px)' }], { duration: 160, easing: 'ease-in', fill: 'forwards' }) : null;
    const ok = id === 'desconto' ? await salvarDesconto(form)
      : id === 'pessoa' ? await gravar({ perfil: { ...(({ norte: _n, ...p }) => p)(dados.perfil), nome: form.elements.nome.value.trim() } }, 'Nome salvo.')
        : await salvarFolha(id, form);
    if (saindo) await saindo.finished.catch(() => {});
    saindo?.cancel();
    if (!ok) { botao.disabled = false; return; }
    if (trocou) { trocou = false; abrirPasso(0); return; } // o novo regime tem as perguntas dele
    if (passo !== null && passo < passosAgora().length - 1) { abrirPasso(passo + 1); return; }
    const noFim = passo !== null;
    passo = null;
    renderizar();
    folha?.fechar();
    if (noFim) destacarDescontos();
  }

  async function mudarFoto(foto) {
    const norte = { ...dados.perfilNorte };
    if (foto) norte.foto = foto; else delete norte.foto;
    if (await gravar({ perfilNorte: norte }, foto ? 'Foto salva.' : 'Foto atualizada.')) { renderizar(); abrir(folhaPessoa(dados), 'Você'); }
  }
  async function aoTrocarFoto([arquivo]) {
    let foto;
    try { foto = await reduzirFoto(arquivo); } catch { avisar('Não consegui abrir essa imagem. Tente outra.', 'erro'); return; }
    mudarFoto(foto);
  }

  async function aoClicarFolha(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ver-foto')) verFoto(dados);
    else if (b.hasAttribute('data-tirar-foto')) mudarFoto('');
    else if (b.dataset.verFase) {
      estado.ano = Math.floor(b.dataset.verFase / 12); estado.mes = b.dataset.verFase % 12;
      verMesNoSalario();
      folha.fechar();
      location.hash = '#/salario';
    } else if (b.hasAttribute('data-desfazer')) folha.avancar(confirmarDesfazer(dados));
    else if (b.hasAttribute('data-confirmar-desfazer')) {
      b.disabled = true;
      if (await gravar(desfazerTroca(dados), 'Mudança desfeita.')) { folha?.fechar(); renderizar(); } else b.disabled = false;
    } else if (b.dataset.encerrar) {
      b.disabled = true;
      if (await salvarDesconto(b.form, true)) { folha?.fechar(); renderizar(); } else b.disabled = false;
    }
  }

  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.folha) abrir(FOLHAS[d.folha](atual(), quando(), { inicio: inicio() }), 'Editar');
    else if (d.fase) abrir(folhaFase(dados, Number(d.fase)), 'Histórico de trabalho');
    else if (d.desconto !== undefined) {
      const hoje = quando(), x = atual();
      const lista = descontosDoPerfil(x.perfil, x.configHolerite, hoje.getFullYear(), hoje.getMonth());
      abrir(folhaDesconto(lista.find((y) => y.id === d.desconto), lista, hoje, inicio()), 'Desconto');
    } else if (b.hasAttribute('data-pessoa')) abrir(folhaPessoa(dados), 'Você');
    else if (b.hasAttribute('data-guia')) abrirPasso(0);
    else if (b.hasAttribute('data-pular-pin')) { avisar(pronto(), 'sucesso'); folha?.fechar(); }
    else if (b.hasAttribute('data-sem-pin')) { marcarFaltaPin(false); renderizar(); avisar('Tudo bem. O PIN continua em Ajustes, quando quiser.'); }
    else if (b.hasAttribute('data-criar-pin')) { if (await criarPin()) { avisar('PIN criado.', 'sucesso'); renderizar(); } }
    else if (b.hasAttribute('data-sair-conta')) { if (!faltaInternet('Sem internet não daria para entrar de novo. Saia quando ela voltar.')) sair(); }
    else if (b.hasAttribute('data-confirmar-email')) {
      b.disabled = true;
      try { await reenviarConfirmacao(); avisar(`Mandamos de novo para ${dados.conta.email}.`, 'sucesso'); } catch (erro) {
        console.warn('Vard: confirmar e-mail', erro?.code);
        avisar(mensagemDeLogin(erro), 'erro');
        b.disabled = false;
      }
    } else if (d.conectar) {
      b.disabled = true;
      try {
        await conectar(d.conectar);
        dados.conta = { ...dadosDaConta(usuarioAtual()), usado: d.conectar };
        avisar(`Conta ${NOME_PROVEDOR[d.conectar]} conectada.`, 'sucesso');
        renderizar();
      } catch (erro) {
        console.warn('Norte: conectar', erro?.code);
        const m = mensagemDeLogin(erro, d.conectar);
        if (m) avisar(m, 'erro');
        b.disabled = false;
      }
    }
  });
  renderizar();
  // o link é aberto fora do app: confere ao abrir o Perfil e a cada volta para ele
  if (dados.conta && !dados.conta.confirmado && !dados.conta.conectadas.length) {
    let conferindo = false;
    const conferir = async (voltou) => {
      if (!raiz.isConnected || dados.conta.confirmado) { parar(); return; }
      if (document.hidden || conferindo) return;
      conferindo = true;
      try {
        if (await emailConfirmado()) {
          parar();
          dados.conta.confirmado = true;
          if (raiz.isConnected) { renderizar(); if (voltou) avisar('E-mail confirmado.', 'sucesso'); }
        }
      } catch { /* sem conexão: confere na próxima volta */ } finally { conferindo = false; }
    };
    const aoVoltar = () => conferir(true);
    const parar = () => { document.removeEventListener('visibilitychange', aoVoltar); removeEventListener('focus', aoVoltar); };
    document.addEventListener('visibilitychange', aoVoltar);
    addEventListener('focus', aoVoltar);
    conferir(false);
  }
  if (regrasPedidas) { regrasPedidas = false; abrir(FOLHAS.regras(atual(), quando(), {}), 'Editar'); } else if (abrirGuia) abrirPasso(0); else convidar();
}
