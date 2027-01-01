// A apresentação de quem chega (dez/2026, pedida pelo Mauro; a referência dele é o
// Calen, com a cara do Vard): um caminho só, em que o mesmo celular, sempre
// inteiro, mostra cada parte do app. Dá para passar com o
// dedo, com os botões ou pelas setas, e quatro passos respondem ao toque. Cada passo
// diz para que serve aquela parte e, na linha `como`, onde tocar para usar.
// Quem cria a conta vê antes da configuração inicial, e o Pular leva direto a ela (pode
// já ter visto pelo "Conheça o Vard"). Antes do login só abre se a pessoa pedir. Os
// números são inventados (os do Simulador saem da conta de verdade) e nada daqui toca nos dados de ninguém.
import { contar as contarUso } from '../dados/uso.js';
import { html, seguro, montar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { selo } from '../ui/selo.js';
import { logoEUA, COM_LOGO } from '../dados/logos.js';
import { BANCOS } from '../dados/bancos.js';
import { cartaoVisual, ESTILOS, preCarregarCartoes } from '../ui/cartao-visual.js';
import { logoDaEmpresa } from '../ui/logo-marca.js';
import { calcularFolha, entradaDoMes } from '../motor/holerite.js';
import { CORES } from '../ui/cores-categorias.js';
import { nomeMes } from '../motor/datas.js';
import { logo, logotipo } from '../ui/marca.js';
import { instalado, ehCelular, ehAndroid, instalaComToque, aoPoderInstalar, navegador } from '../ui/aparelho.js';
import { botaoTema, ligarBotaoTema } from '../ui/botao-tema.js';
import { fimDaAbertura } from '../ui/abertura.js';
import { comoInstalar, tocarInstalar, instalarComAviso, dispensarInstalar } from './instalar.js';

/** A conta recém-criada que ainda não viu nem pulou: fechar o app no meio traz de volta. */
const FALTA = 'norte:entrada-falta';
export const marcarApresentar = (uid) => { try { localStorage.setItem(FALTA, uid); } catch { /* sem armazenamento */ } };
export const faltaApresentar = (uid) => { try { return localStorage.getItem(FALTA) === uid; } catch { return false; } };

const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Os centavos menores, como no app. Só recebe número. */
const grande = (v) => real(v).replace(/,(\d\d)$/, '<small>,$1</small>');
const real = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- O que o celular mostra em cada passo ----------

const SALARIOS = [2000, 3500, 6000];
const EXTRAS = { nada: [2, {}], hora: [2, { ext50: 10 }], ferias: [2, { ferias: { ativa: true, dias: 20, inicio: 16 } }], decimo: [11, {}] };
/** O mês de quem ganha `bruto`, com hora extra, férias ou 13º: a mesma conta do Simulador, sem vale nem dependentes. */
export function doSimulador(bruto, extra = 'nada') {
  const [mes, muda] = EXTRAS[extra], ano = 2026;
  const dados = { perfil: { regime: 'CLT', cidade: 'São Paulo - SP', temVale: 'Não', dependentes: '0', horas: '220', salario: String(bruto) }, configHolerite: {}, saldoBaseMensal: {}, decimoTerceiro: {} };
  const c = calcularFolha({ ...entradaDoMes(dados, ano, mes), ...muda }, dados, ano, mes);
  return { mes, cai: c.liquido, ganhos: c.proventos, descontos: c.descontos, entradas: c.recebimentos.filter((r) => r.valor > 0).sort((x, y) => y.data - x.data || (x.tipo === 'salario') - (y.tipo === 'salario')) };
}
const DETALHE = { hora: 'Com 10 horas extras', ferias: '20 dias, com 1/3', decimo: '2ª parcela' };

// O app dentro do celular copia o de verdade (cabecalho.js, painel.js, extrato.js,
// barra-telas em main.js), com pessoa e valores inventados: mudou lá, muda aqui.
const ROSTO = seguro('<svg class="app-rosto" viewBox="0 0 40 40"><rect width="40" height="40" fill="#CFE0D6"/><path d="M11 20c-1-10 3-14 9-14s10 4 9 14l1 8H10z" fill="#4A3228"/><path d="M5 42c0-9 6-12 15-12s15 3 15 12z" fill="#2F7D5B"/><path d="M16.500 25h7v7a3.500 3.500 0 0 1-7 0z" fill="#D9A07C"/><ellipse cx="20" cy="19" rx="6.600" ry="8" fill="#E8B793"/><path d="M13 19c0-6 3-8 6-8 2 3 6 4 8 4v4c1-8-2-11-7-11s-8 3-7 11z" fill="#4A3228"/><path d="M17.300 22.300q2.700 2.300 5.400 0" fill="none" stroke="#9A5B45" stroke-width=".9" stroke-linecap="round"/></svg>');
const ABAS = [['carteira', 'carteira', 'Carteira'], ['extrato', 'movimentos', 'Extrato'], ['novo'], ['simulador', 'calculadora', 'Simulador'], ['mais', 'grade', 'Mais']];
/** O que se abre por Mais tem a seta de voltar ao lado do título. */
const tituloNoApp = (titulo, aba) => html`<h2>${aba === 'mais' ? html`<i>${icone('voltar', 18)}</i>` : ''}${titulo}</h2>`;
const comoNoApp = (titulo, aba, corpo) => html`<div class="app">
  <div class="app__topo">${ROSTO}<b>Olá, Isa!</b><i>${icone('busca', 18)}</i><i>${icone('olho', 18)}</i><span><em>${icone('sol', 16)}</em><em>${icone('lua', 16)}</em></span></div>
  ${titulo ? tituloNoApp(titulo, aba) : ''}${corpo}
  <div class="app__abas">${ABAS.map(([id, ic, nome]) => (id === 'novo' ? html`<em>${icone('mais', 26)}</em>` : html`<span class="${id === aba ? 'agora' : ''}">${icone(ic, 22)}${nome}</span>`))}</div></div>`;
/** A janela que sobe por cima da Carteira, com o X, como no app. */
const janelaNoApp = (titulo, corpo) => html`${comoNoApp('Carteira', 'carteira', '')}<div class="app-janela"><header><b>${titulo}</b><i>${icone('fechar', 18)}</i></header>${corpo}</div>`;

// sem `id` é uma loja sem logo: fica o ícone da categoria, como no app. Entrada e transferência entre contas também
const noExtrato = ([id, nome, onde, v, tipo = 'saida', dia = '13', semana = 'sex']) => html`<li class="${tipo === 'entrada' ? 'entrou' : tipo === 'nova' ? 'ent-nova' : tipo === 'apagar' ? 'a-pagar' : tipo}"><i>${tipo === 'entrada' ? icone('entrada', 18) : id ? logoDaEmpresa(id) : icone(tipo === 'transf' ? 'repetir' : 'l-utensils', 18)}<small><b>${dia}</b> ${semana}</small></i><span><b>${nome}</b><small>${onde}</small></span><span><b>${tipo === 'entrada' ? '+' : tipo === 'transf' ? '' : '−'}R$ ${v}</b><em>${tipo === 'apagar' ? '' : icone('pagar', 12)}${tipo === 'entrada' ? 'Recebido' : tipo === 'transf' ? 'Feita' : tipo === 'apagar' ? 'A pagar' : 'Pago'}</em></span></li>`;
/** O mês da Isa: o que entra, o que sai e o que só muda de conta. A lista sobe e desce na tela. */
const MOVIMENTOS = [[null, 'Salário', 'Itaú', '2.663,32', 'entrada'], ['mercado-livre', 'Mercado Livre', 'Compras · Itaú', '129,90', 'apagar'], [null, 'Para o Nubank', 'Do Itaú · Transferência', '300,00', 'transf'],
  ['netflix', 'Netflix', 'Assinaturas · Nubank', '44,90', 'saida', '12', 'qui'], ['shopee', 'Shopee', 'Compras · Mercado Pago', '58,70', 'saida', '11', 'qua'], [null, 'Cantina da Praça', 'Alimentação · Itaú', '62,50', 'saida', '11', 'qua'],
  ['spotify', 'Spotify', 'Assinaturas · Nubank', '23,90', 'saida', '10', 'ter'], ['amazon', 'Amazon', 'Compras · Itaú', '89,00', 'saida', '9', 'seg']];
/** O tamanho do acervo, contado do que vem no app. */
const QUANTOS_BANCOS = Object.values(BANCOS).filter((b) => !b.icone).length;
const QUANTOS_CARTOES = Object.values(ESTILOS).reduce((t, l) => t + l.filter((e) => e[2]?.arte).length, 0);
/** Os cartões do exemplo: desenhos de verdade do app, com final inventado. */
const CARTOES = [['itau', '', 'Itaú'], ['nubank', '', 'Nubank'], ['bradesco', '', 'Bradesco'], ['inter', '', 'Inter']];
const plastico = ([banco, estilo], i) => cartaoVisual({ estilo, tipo: 'credito', final: String(1234 + i * 1111) }, { banco }, { classe: 'cc--parado', dono: 'ISA MODESTO' });
const LOGOS = ['itau', 'nubank', 'bradesco', 'caixa', 'santander', 'inter', 'mp', 'picpay', 'bb', 'c6', 'pagbank', 'neon'];
/** De onde sai cada gasto: a sobra de cada dinheiro do mês, como nos cartões da Carteira. */
const SOBRAS = [['Salário', 3191, 1900], ['Vale', 1400, 650], ['Férias', 2849, 900]].map(([nome, entrou, gasto]) => ({ nome, entrou, gasto, sobra: entrou - gasto }));
const FATIAS = [['Casa', 1450, 'l-lamp'], ['Alimentação', 980, 'l-utensils'], ['Transporte', 420, 'l-car'], ['Lazer', 250, 'l-party-popper']];
const TOTAL = FATIAS.reduce((t, [, v]) => t + v, 0);
const inteiro = (v) => v.toLocaleString('pt-BR');
/** A rosca da Análise: cada fatia é um traço do mesmo círculo. */
const rosca = () => { let ja = 0; return seguro(`<svg class="app-rosca" viewBox="0 0 100 100">${FATIAS.map(([, v], i) => { const p = (v / TOTAL) * 100, traco = `<circle data-fatia-rosca="${i}" cx="50" cy="50" r="40" pathLength="100" stroke="${CORES[i]}" stroke-dasharray="${p - 1.2} ${101.2 - p}" stroke-dashoffset="${-ja}"/>`; ja += p; return traco; }).join('')}</svg>`); };
/** Quanto vira guardar R$ 100 por mês a 10% ao ano. */
const rende = (anos) => { const m = 1.1 ** (1 / 12); return Array.from({ length: anos * 12 }).reduce((t) => (t + 100) * m, 0); };
const partesNoApp = (qual) => html`<div class="app-partes">${['Renda fixa', 'Bolsa'].map((x) => html`<span class="${x === qual ? 'agora' : ''}">${x}</span>`)}</div>`;
const acao = (c) => () => html`<span class="app-papel"><img src="${logoEUA({ c })}" alt="" decoding="async"></span>`;
/** Um papel de cada tipo que dá para acompanhar. */
const PAPEIS = [[acao('VALE'), 'Vale', 'Ação do Brasil', '+1,20%'], [() => html`<span class="app-papel">${icone('l-building-2', 20)}</span>`, 'MXRF11', 'Fundo imobiliário', '+0,35%'], [acao('AAPL'), 'Apple', 'Ação dos Estados Unidos', '−0,80%']];
// uma frase falada do jeito de cada um: o motor de verdade tira dela o que o recibo mostra (tests/motor/voz.test.mjs)
const FRASE = 'Geladeira Brastemp 4 mil em 10 vezes no crédito do Itaú, observação: é pra casa nova';
/** Um aviso discreto de que ali se toca; some quando a cena começa. */
const TOQUE = html`<span class="ent-toque" aria-hidden="true">Toque aqui</span>`;
const MESES = [['Jan', 200], ['Fev', 100], ['Mar', -100], ['Abr', 250]].map(([nome, sobra], i, l) => ({ nome, sobra, soma: l.slice(0, i + 1).reduce((s, [, v]) => s + v, 0), antes: l.slice(0, i).reduce((s, [, v]) => s + v, 0) }));
const NOMES = { Jan: 'janeiro', Fev: 'fevereiro', Mar: 'março', Abr: 'abril' };
/** O mês numa conta que se lê de cima a baixo: o que já vinha, o que o mês põe ou usa e com quanto a pessoa fica. */
const doMes = ({ nome, sobra, soma, antes }) => html`<b>${sobra < 0 ? `Em ${NOMES[nome]}, sai mais do que entra` : `Em ${NOMES[nome]}, sobra dinheiro`}</b>
  <span class="ent-soma">${antes ? html`<span><small>Já tinha</small>R$ ${antes}</span>` : ''}<span class="${sobra < 0 ? 'sai' : 'entra'}"><small>${sobra < 0 ? 'Usa' : 'Sobra'}</small>${sobra < 0 ? '−' : antes ? '+' : ''} R$ ${Math.abs(sobra)}</span><span><small>Fica com</small>= R$ ${soma}</span></span>`;

const PASSOS = [
  { id: 'oi', titulo: ['Seu dinheiro', 'com rumo'], texto: 'Veja para que serve cada parte do app. É rapidinho.' },
  { id: 'saldo', titulo: ['Quanto dá', 'para gastar?'], texto: html`A <b>Carteira</b> soma os seus bancos e diz quanto você pode gastar.`, como: ['grade', html`Para começar: <b>Mais → Contas</b>`],
    tela: () => comoNoApp('', 'carteira', html`<div class="app-pode"><span>Pode gastar</span><strong>R$ 640<small>,00</small></strong><small>R$ 26,66 por dia até 06/04</small></div>
      <h3>Fique de olho</h3><ul class="app-olho">${[['Fatura', '9 dias', 1, 'Nubank', '318,40'], ['Fatura', '12 dias', 0, 'Itaú', '842,30']].map(([tipo, quando, i, nome, v]) => html`<li><div><em>${tipo}</em><em>${quando}</em>${plastico(CARTOES[i], i)}</div><p><b>${nome}</b>: R$ ${v}. Seu dinheiro cobre.</p></li>`)}</ul>
      <h3>Gastos recentes</h3><ul class="app-recentes"><li>${logoDaEmpresa('ifood')}<span>iFood<small>Ontem</small></span><b>R$ 32,90</b></li></ul>`),
    solto: () => html`<div class="ent-cartao ent-gastar"><i>${icone('pagar', 20)}</i><span><small>Todas as contas têm dinheiro</small><b>Pode gastar R$ 640</b></span></div>` },
  { id: 'logos', titulo: ['Seus bancos', 'e suas lojas'], texto: `Suas contas e compras aparecem com o logo certo. O Vard já conhece ${QUANTOS_BANCOS} bancos e ${COM_LOGO.size} lojas e serviços.`, como: ['movimentos', html`Na aba <b>Extrato</b>`],
    tela: () => comoNoApp('Extrato', 'extrato', html`<div class="app-rolo"><ul class="app-extrato" data-rolo>${MOVIMENTOS.map(noExtrato)}</ul></div>`),
    solto: () => html`<div class="ent-cartao ent-logos" aria-hidden="true"><p><span><b>${QUANTOS_BANCOS}</b> bancos</span><span><b>${COM_LOGO.size}</b> lojas e serviços</span></p><div>${[...LOGOS, ...LOGOS].map((id) => selo(id))}</div></div>` },
  { id: 'cartoes', titulo: ['Seus cartões,', 'como são'], texto: `Adicione o seu e ele aparece igual ao de verdade. São ${QUANTOS_CARTOES} modelos desenhados.`, como: ['cartao', html`Toque em <b>Mais → Cartões</b>`],
    tela: () => comoNoApp('Cartões', 'mais', html`<span class="app-novo">${icone('mais', 16)}Adicionar cartão</span><div class="app-cartoes">${CARTOES.map((c, i) => html`<span data-plastico="${i}">${plastico(c, i)}</span>`)}</div>
      <div class="app-bloco app-fatura"><small>Fatura de março</small><b>R$ 842,30</b><small>Vence dia 10 · Sobram R$ 3.157,70 de limite</small></div>`),
    solto: () => html`<div class="ent-cartao ent-plasticos"><div class="ent-plasticos__bancos">${CARTOES.map(([, , nome], i) => html`<button type="button" data-cartao-demo="${i}" aria-pressed="false">${nome}</button>`)}</div></div>` },
  { id: 'voz', titulo: ['Falou,', 'anotou'], texto: 'Comprou, pagou ou recebeu? Diga em voz alta e o Vard preenche para você.', como: ['microfone', html`Toque no <b>+</b> do menu de baixo e no <b>microfone</b>`],
    tela: () => janelaNoApp('Novo gasto', html`<div class="ent-voz"><p data-frase><span class="ent-voz__dica">Toque e fale o que você comprou</span></p>
      <div class="ent-voz__onda" aria-hidden="true">${Array.from({ length: 17 }, (_, i) => html`<i style="--i:${i};--h:${(0.35 + 0.65 * Math.abs(Math.sin(i * 1.7))).toFixed(2)}"></i>`)}</div></div>`),
    solto: () => html`<div class="ent-falar"><button type="button" class="ent-mic" data-falar-demo aria-label="Ouvir um exemplo">${icone('microfone', 30)}</button>${TOQUE}</div>
      <dl class="ent-cartao ent-recibo">${[['Descrição', 'Geladeira Brastemp'], ['Valor', 'R$ 4.000,00'], ['Pagamento', '10x de R$ 400,00'], ['Cartão', 'Crédito Itaú'], ['Categoria', 'Casa'], ['Subcategoria', 'Eletrodomésticos'], ['Observação', 'É pra casa nova']].map(([t, v], i) => html`<div style="--i:${i}"><dt>${t}</dt><dd>${v}</dd></div>`)}</dl>` },
  { id: 'banco', titulo: ['O banco avisou?', 'É só confirmar'], texto: 'No iPhone, a compra chega preenchida. O Vard não pede a senha do banco.', como: ['sino', html`Só no iPhone: <b>Mais → Ajustes → Notificações do banco</b>`],
    tela: () => html`<div class="ent-trava"><small>sexta-feira, 13 de março</small><strong>10:26</strong></div>
      <div class="ent-extrato">${comoNoApp('Extrato', 'extrato', html`<ul class="app-extrato">${[['ifood', 'iFood', 'Alimentação · Nubank', '32,90', 'nova'], ['uber', 'Uber', 'Transporte · Nubank', '18,40'], MOVIMENTOS[0]].map(noExtrato)}</ul>`)}</div>`,
    solto: () => html`<div class="ent-cartao ent-aviso">${selo('nubank')}<span><b>Compra de R$ 32,90</b><small>iFood, no débito</small></span>
      <button type="button" class="botao botao--p" data-lancar-demo><span class="rot">Lançar</span></button>${TOQUE}</div>` },
  { id: 'salario', titulo: ['Quanto cai', 'na conta?'], texto: html`Hora extra, férias, 13º e descontos: ele calcula tudo e já põe no seu <b>Extrato</b>.`, como: ['dinheiro', html`Abra a aba <b>Simulador</b>`],
    tela: () => comoNoApp('Simulador', 'simulador', html`<div class="app-recebe"><small data-cai-mes></small><strong data-cai></strong><p data-cai-conta></p></div><ul class="app-datas" data-cai-dias></ul>`),
    solto: () => html`<div class="ent-cartao ent-salario"><p>Toque e veja a conta mudar</p><div>${SALARIOS.map((v) => html`<button type="button" data-salario="${v}" aria-pressed="false">${v.toLocaleString('pt-BR')}</button>`)}</div>
      <div>${[['hora', 'Hora extra'], ['ferias', 'Férias'], ['decimo', '13º']].map(([id, nome]) => html`<button type="button" data-extra="${id}" aria-pressed="false">${nome}</button>`)}</div><small>Exemplo CLT. Também tem para PJ.</small></div>` },
  { id: 'sobra', titulo: ['Salário, vale', 'ou férias'], texto: 'Você diz de onde sai cada gasto e vê quanto ainda sobra de cada dinheiro.', como: ['banco', html`Abra a <b>Carteira</b> e veja o quadro <b>Sobra</b>`],
    tela: () => comoNoApp('Carteira', 'carteira', html`<h3>Sobra em março</h3><ul class="app-sobras">${SOBRAS.map((x, i) => html`<li data-sobra-cartao="${i}"><b>${x.nome}</b><b>R$ ${inteiro(x.sobra)},00</b><u><i style="width:${Math.round((x.sobra / x.entrou) * 100)}%"></i></u></li>`)}</ul>`),
    solto: () => html`<div class="ent-cartao ent-meses"><p data-sobra-diz aria-live="polite"></p><div class="ent-tres">${SOBRAS.map((x, i) => html`<button type="button" data-sobra="${i}" aria-pressed="false">${x.nome}</button>`)}</div></div>` },
  { id: 'meses', titulo: ['Veja hoje como ficam', 'os próximos meses'], texto: 'O Vard mostra quanto deve sobrar em cada mês e te avisa antes se algum for apertar, pra você se organizar a tempo.', como: ['calendario', html`Abra a <b>Carteira</b> e veja <b>Próximos meses</b>`],
    tela: () => janelaNoApp('Próximos meses', html`<ul class="app-meses">${MESES.map((m, i) => { const nome = NOMES[m.nome]; return html`<li data-linha-mes="${i}"><b>${nome.charAt(0).toUpperCase() + nome.slice(1)}</b><b>R$ ${real(m.soma)}</b><small>${m.sobra < 0 ? `Gasta R$ ${-m.sobra} a mais do que entra` : `Sobra R$ ${m.sobra} no mês`}</small></li>`; })}</ul>`),
    solto: () => html`<div class="ent-cartao ent-meses"><p data-mes-diz aria-live="polite"></p>
      <div>${MESES.map((m, i) => html`<button type="button" data-mes="${i}" aria-pressed="false" aria-label="${NOMES[m.nome]}"><i class="${m.sobra < 0 ? 'falta' : ''}" style="--v:${Math.abs(m.sobra) / 250}"></i><span>${m.nome}</span></button>`)}</div></div>` },
  { id: 'analise', titulo: ['Para onde foi', 'o dinheiro?'], texto: html`A <b>Análise</b> separa os gastos por categoria e compara com o mês passado. Outros períodos, é só perguntar ao <b>Assistente</b>.`, como: ['pizza', html`Fica em <b>Mais → Análise</b>`],
    tela: () => comoNoApp('Análise', 'mais', html`<div class="app-analise"><small>Gastos do mês</small><strong>R$ ${inteiro(TOTAL)}<small>,00</small></strong><div>${rosca()}<span data-fatia-diz></span></div></div>`),
    solto: () => html`<div class="ent-cartao ent-fatias">${FATIAS.map(([nome, v], i) => html`<button type="button" data-fatia="${i}" aria-pressed="false" style="--cor:${CORES[i]}"><i></i><span>${nome}</span><b>R$ ${inteiro(v)}</b></button>`)}</div>` },
  { id: 'mais', titulo: ['E ainda', 'tem mais'], texto: html`Simule renda fixa, acompanhe a Bolsa do Brasil e dos Estados Unidos e veja em <b>Conquistas</b> a sua evolução no app.`, como: ['grade', html`<b>Mais → Mercado financeiro</b> ou <b>Conquistas</b>`],
    // um app só, em que troca o miolo: o cabeçalho e o menu ficam parados
    tela: () => comoNoApp('', 'mais', html`<div class="app-paineis">
      <div data-painel="renda">${tituloNoApp('Mercado financeiro', 'mais')}${partesNoApp('Renda fixa')}<div class="app-bloco"><small>Guardando R$ 100 por mês</small><ul class="app-rende">${[1, 5, 10].map((a) => html`<li><i style="--v:${Math.max(.06, rende(a) / rende(10)).toFixed(2)}"></i><b>R$ ${inteiro(Math.round(rende(a)))}</b><small>${a} ${a === 1 ? 'ano' : 'anos'}</small></li>`)}</ul><small>Exemplo com 10% ao ano, antes do imposto</small></div></div>
      <div data-painel="bolsa">${tituloNoApp('Mercado financeiro', 'mais')}${partesNoApp('Bolsa')}<div class="app-bloco"><ul class="app-papeis">${PAPEIS.map(([marca, nome, tipo, v]) => html`<li>${marca()}<span><b>${nome}</b><small>${tipo}</small></span><b class="${v.startsWith('−') ? 'sai' : 'entra'}">${v}</b></li>`)}</ul><small>Variações de exemplo</small></div></div>
      <div data-painel="conquistas">${tituloNoApp('Conquistas', 'mais')}<p class="app-jogo">Um joguinho do app, sem prêmio</p><div class="app-nivel"><i><small>Nível</small><b>2</b></i><div><b>No caminho</b><small>280 pontos</small><u><i style="width:60%"></i></u><small>Faltam 120 para o nível 3</small></div></div>
        <ul class="app-medalhas">${[['mais', 'Primeiro passo'], ['calendario', 'Semana firme'], ['alvo', 'Com meta']].map(([ic, nome]) => html`<li><i>${icone(ic, 24)}</i>${nome}</li>`)}</ul></div></div>`),
    solto: () => html`<div class="ent-cartao ent-dois">${[['renda', 'Renda fixa'], ['bolsa', 'Bolsa'], ['conquistas', 'Conquistas']].map(([id, nome]) => html`<button type="button" data-ver="${id}" aria-pressed="false">${nome}</button>`)}</div>` },
];
const INSTALAR = { id: 'instalar', titulo: ['Deixe o Vard', 'à mão'], texto: 'É o melhor jeito de usar: abre com um toque, em tela cheia.' };
/** O número no ícone é um desenho só, para o algarismo inclinar junto com a bolinha. */
const NUMERO = seguro('<svg class="app-num" viewBox="0 0 28 28"><circle cx="14" cy="14" r="14" fill="#E5484D"/><text x="14" y="19.5" text-anchor="middle" font-size="16" font-weight="600" fill="#fff">2</text></svg>');
/** Os quadrados dos outros apps, com o do Vard no meio deles e o número do que falta confirmar. */
const telaInicial = () => html`<div class="app-inicio">${Array.from({ length: 12 }, (_, i) => (i === 1 ? html`<span class="varde"><i>${logo(34)}${NUMERO}</i>Vard</span>` : html`<span><i></i></span>`))}</div>`;
const AVISOS = { id: 'avisos', titulo: ['Depois,', 'ligue os avisos'], texto: 'No iPhone, abra o Vard pelo ícone da tela inicial e ligue as notificações do banco. O número no ícone mostra quantos movimentos faltam confirmar.', como: ['sino', html`<b>Mais → Ajustes → Notificações do banco</b>`],
  tela: telaInicial,
  solto: () => html`<dl class="ent-cartao ent-onde"><div><dt>Só no iPhone</dt><dd>O número no ícone do app</dd></div></dl>` };

// ---------- A tela ----------

let aberta = null;
/** `aoCriar` e `aoEntrar`: para onde os botões do fim levam. `rever`: quem já tem conta só fecha.
 *  `contaNova`: a de quem acabou de criar a conta; terminar ou pular leva à configuração (`aoCriar`). */
export function abrirEntrada({ aoCriar, aoEntrar, rever = false, contaNova = false } = {}) {
  if (aberta) return;
  // no computador o passo de instalar fala do celular, com o caminho do iPhone e o do Android
  // ler o aviso do banco é só do iPhone: no Android esses dois passos não aparecem
  const android = ehAndroid();
  const passos = [...PASSOS.filter((p) => !android || p.id !== 'banco'), INSTALAR, ...(android ? [] : [AVISOS])];
  preCarregarCartoes();
  let qual = 'iphone';
  const el = document.createElement('div');
  el.className = 'entrada';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Conheça o Vard');
  const comTela = passos.filter((p) => p.tela);
  montar(el, html`
    <div class="ent__palco"><div class="ent__corpo" aria-hidden="true">${[8, 7, 6, 5, 4, 3, 2, 1].map((z) => html`<i class="ent__lado" style="--z:${z}"></i>`)}</div><div class="ent__fone" aria-hidden="true"><div class="ent__vidro">${comTela.map((p) => html`<div class="ent__tela" data-tela="${p.id}">${p.tela()}</div>`)}</div></div></div>
    <div class="ent__base" aria-hidden="true"></div>
    <div class="ent__soltos">${comTela.map((p) => html`<div class="ent__solto" data-solto="${p.id}" inert>${p.solto()}</div>`)}</div>
    <div class="ent__topo"><button type="button" class="ent__voltar" data-ent-voltar aria-label="Voltar" hidden>${icone('voltar', 22)}</button>
      <div class="ent__trilho" role="img">${passos.map(() => html`<i></i>`)}</div>
      ${botaoTema()}
      <button type="button" class="ent__pular" data-ent-pular>${rever && !contaNova ? 'Fechar' : 'Pular'}</button></div>
    <div class="ent__marca">${logotipo(38)}</div>
    <div class="ent__falas">${passos.map((p, i) => html`<section class="ent__fala" data-fala="${i}" inert aria-hidden="true"><h1 tabindex="-1"><span>${p.titulo[0]}</span> <span class="ent__pedra">${p.titulo[1]}</span></h1><p>${p.texto}</p>${p.como ? html`<p class="ent__como">${icone(p.como[0], 18)}<span>${p.como[1]}</span></p>` : ''}</section>`)}</div>
    <div class="ent__instalar" inert><span class="inst__app" aria-hidden="true">${logo(34)}</span><div data-instalar-como></div></div>
    <div class="ent__acoes"><button type="button" class="botao ent__seguir" data-ent-seguir><span class="rot"></span></button>
      <button type="button" class="ent__outro" data-ent-outro></button></div>`);

  let n = 0, vez = 0, andando = false;
  const tempos = new Set();
  const depois = (ms, fn) => { const minha = vez, t = setTimeout(() => { tempos.delete(t); if (minha === vez && el.isConnected) fn(); }, calmo() ? 0 : ms); tempos.add(t); };
  const q = (s) => el.querySelector(s);

  // ---------- Cada cena ----------
  const falar = () => {
    const frase = q('[data-frase]'), palavras = FRASE.split(' ');
    vez += 1; // um toque recomeça a cena
    el.classList.remove('ent--anotou');
    el.classList.add('ent--fala');
    montar(frase, html`${palavras.map((p) => html`<span>${p} </span>`)}`);
    [...frase.children].forEach((s, i) => depois(250 + i * 130, () => s.classList.add('dita')));
    depois(250 + palavras.length * 130 + 250, () => { el.classList.remove('ent--fala'); el.classList.add('ent--anotou'); });
  };
  const verMes = (i) => {
    montar(q('[data-mes-diz]'), doMes(MESES[i]));
    el.querySelectorAll('[data-mes]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    el.querySelectorAll('[data-linha-mes]').forEach((l, k) => l.classList.toggle('agora', k === i));
    if (passos[n].id === 'meses') caber();
  };
  let salario = SALARIOS[0], extra = 'nada';
  const verSalario = (v, e = extra) => {
    salario = v; extra = e;
    const c = doSimulador(v, e);
    q('[data-cai-mes]').textContent = `Você recebe em ${nomeMes(c.mes)}`;
    q('[data-cai]').innerHTML = `R$ ${grande(c.cai)}`;
    montar(q('[data-cai-conta]'), html`<span>Ganhos <b class="entra">R$ ${real(c.ganhos)}</b></span><span>Descontos <b class="sai">R$ ${real(c.descontos)}</b></span>`);
    montar(q('[data-cai-dias]'), html`${c.entradas.map((r) => html`<li><i><b>${r.data.getDate()}</b>${nomeMes(r.data.getMonth()).slice(0, 3)}</i><span><b>${r.nome}</b><small>${r.tipo === 'salario' ? (e === 'hora' ? DETALHE.hora : 'Já com os descontos') : DETALHE[r.tipo]}</small></span><b class="entra">R$ ${real(r.valor)}</b></li>`)}`);
    el.querySelectorAll('[data-salario]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.salario) === v)));
    el.querySelectorAll('[data-extra]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.extra === e)));
    if (passos[n].id === 'salario') caber();
  };
  const marcar = (dado, qual) => el.querySelectorAll(`[data-${dado}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(`data-${dado}`) === String(qual))));
  const verSobra = (i) => {
    const x = SOBRAS[i];
    montar(q('[data-sobra-diz]'), html`<span class="ent-soma"><span><small>Entrou</small>R$ ${inteiro(x.entrou)}</span><span class="sai"><small>Gastos</small>− R$ ${inteiro(x.gasto)}</span><span class="entra"><small>Sobra</small>= R$ ${inteiro(x.sobra)}</span></span>`);
    marcar('sobra', i);
    el.querySelectorAll('[data-sobra-cartao]').forEach((c, k) => c.classList.toggle('agora', k === i));
    if (passos[n].id === 'sobra') caber();
  };
  const verFatia = (i) => {
    const [nome, v, ic] = FATIAS[i];
    montar(q('[data-fatia-diz]'), html`${icone(ic, 20)}<b>${Math.round((v / TOTAL) * 100)}%</b><small>${nome}</small>`);
    marcar('fatia', i);
    el.querySelectorAll('[data-fatia-rosca]').forEach((c, k) => c.classList.toggle('agora', k === i));
  };
  const verPainel = (id) => { marcar('ver', id); q('[data-tela=mais]').dataset.ver = id; };
  const verCartao = (i) => {
    marcar('cartao-demo', i);
    el.querySelectorAll('[data-plastico]').forEach((c, k) => c.classList.toggle('agora', k === i));
  };
  // o extrato sobe até o último movimento e volta, dentro do que sobra da tela do celular
  let rolagem = null;
  const rolar = () => {
    const lista = q('[data-rolo]'), caixa = lista.parentElement;
    const alto = Math.max(90, q('[data-solto=logos] .ent-cartao').getBoundingClientRect().top - caixa.getBoundingClientRect().top - 6);
    caixa.style.height = `${alto}px`;
    const falta = lista.offsetHeight - alto + 6;
    if (falta <= 0 || calmo()) return;
    const em = (y, offset) => ({ transform: `translateY(${-y}px)`, offset, easing: 'ease-in-out' });
    rolagem = lista.animate([em(0, 0), em(0, .12), em(falta, .48), em(falta, .62), em(0, 1)], { duration: 9000, iterations: Infinity });
  };
  /** Nada cortado: se a tela do passo não cabe acima do cartão que salta, o app dentro do
   *  celular encolhe um pouco; o item de lista que ainda assim não couber sai inteiro. */
  const caber = () => {
    const p = passos[n], tela = p.tela && q(`[data-tela=${p.id}]`);
    if (!tela) return;
    const itens = [...tela.querySelectorAll('.app-olho li, .app-recentes li, .app-datas li, .app-meses li, .app-sobras li')];
    tela.style.removeProperty('--p');
    itens.forEach((li) => li.style.removeProperty('visibility'));
    const solto = q(`[data-solto=${p.id}]`), fone = q('.ent__fone');
    if (!solto.firstElementChild || p.id === 'logos' || p.id === 'banco' || p.id === 'avisos') return;
    const vidro = q('.ent__vidro');
    const limite = solto.offsetTop + solto.firstElementChild.offsetTop - (fone.offsetTop + vidro.offsetTop + fone.clientTop) - 8;
    const fundo = (e) => { let y = e.offsetHeight; for (let x = e; x && x !== tela; x = x.offsetParent) y += x.offsetTop; return y; };
    const blocos = [...tela.querySelectorAll('.app > :not(.app__abas), .app-janela > *')];
    for (let escala = 1; escala >= .66; escala -= .04) {
      tela.style.setProperty('--p', `calc(var(--l) * ${(0.9086 * escala / 360).toFixed(6)})`);
      if (Math.max(...blocos.map(fundo)) <= limite) break;
    }
    itens.forEach((li) => { if (fundo(li) > limite) li.style.visibility = 'hidden'; });
  };
  /** O celular começa logo abaixo da fala e cabe inteiro até os botões; em tela baixa ele não
   *  encolhe a ponto de não se ler: o pé some atrás dos botões. No computador o tamanho é do CSS. */
  const medir = () => {
    const pe = (i) => { const f = q(`[data-fala="${i}"]`); return f.offsetTop + f.offsetHeight + 12; };
    const estreita = innerWidth < 900;
    // um lugar só para o aparelho, abaixo da fala mais alta: de um passo para o outro ele não pula nem muda de tamanho
    const topo = !estreita ? pe(n) : Math.max(...comTela.map((p) => pe(passos.indexOf(p))));
    if (passos[n] === INSTALAR) el.style.setProperty('--topo-instalar', `${pe(n)}px`);
    el.style.setProperty('--topo-fone', `${topo}px`);
    if (estreita) {
      // na primeira cena a fala é mais alta: o mesmo aparelho só desce um pouco, e sobe deslizando
      el.style.setProperty('--desce', `${n === 0 ? Math.max(0, pe(0) - topo) : 0}px`);
      // com um botão só embaixo, que é o caso da maioria dos passos
      const outro = q('[data-ent-outro]'), comOutro = !outro.hidden;
      el.classList.remove('ent--comoutro'); outro.hidden = true;
      const cabe = (q('.ent__acoes').offsetTop - 12 - topo) / 2.0612;
      el.classList.toggle('ent--comoutro', comOutro); outro.hidden = !comOutro;
      el.style.setProperty('--l', `${Math.round(Math.min(innerWidth * .774, 314, Math.max(cabe, Math.min(innerWidth * .66, 236))))}px`);
    } else {
      el.style.removeProperty('--l'); el.style.removeProperty('--desce');
      el.style.setProperty('--topo-acoes', `${topo + 16}px`); // o botão vem depois da fala, do tamanho que ela tiver
    }
    caber();
  };
  const AO_CHEGAR = {
    logos: () => depois(1000, rolar),
    cartoes: () => { verCartao(0); [1, 2, 3].forEach((i) => depois(i * 1700, () => verCartao(i))); },
    sobra: () => { verSobra(0); depois(1900, () => verSobra(1)); depois(3800, () => verSobra(2)); },
    analise: () => { verFatia(0); depois(1700, () => verFatia(1)); depois(3400, () => verFatia(2)); },
    mais: () => { verPainel('renda'); depois(2800, () => verPainel('bolsa')); depois(5600, () => verPainel('conquistas')); },
    voz: () => { montar(q('[data-frase]'), html`<span class="ent-voz__dica">Toque e fale o que você comprou</span>`); },
    salario: () => { verSalario(SALARIOS[0], 'nada'); depois(1500, () => verSalario(SALARIOS[1])); depois(3000, () => verSalario(SALARIOS[1], 'hora')); depois(4700, () => verSalario(SALARIOS[1], 'ferias')); },
    meses: () => { verMes(0); depois(1500, () => verMes(1)); depois(3200, () => verMes(2)); depois(6400, () => verMes(3)); },
    instalar: () => mostrarInstalar(),
  };

  // ---------- Passos ----------
  const ultimo = () => n === passos.length - 1;
  let pararFilme = () => {};
  // quem já abre pelo ícone também vê o passo; ali o iPhone não diz qual Safari é: vale o filme
  const noIcone = instalado() && !android;
  function mostrarInstalar() {
    pararFilme();
    const area = q('[data-instalar-como]');
    if (!area) return;
    montar(area, !ehCelular() ? html`<div class="ent__qual" role="group" aria-label="Seu celular">${[['iphone', 'iPhone'], ['android', 'Android']].map(([id, nome]) => html`<button type="button" data-qual="${id}" aria-pressed="${String(id === qual)}">${nome}</button>`)}</div>
        <p class="ent__onde">No celular, abra <b>${location.host}${location.pathname.replace(/index\.html$/, '')}</b> no ${qual === 'iphone' ? 'Safari' : 'Chrome'}.</p>${comoInstalar(qual === 'iphone' ? 'safari-27' : 'chrome')}`
      : instalaComToque() ? html`<p class="ent__umtoque">Aqui é só um toque. Depois, abra o Vard pelo ícone.</p>` : comoInstalar(noIcone ? 'safari-27' : navegador()));
    area.parentElement.classList.toggle('ent__instalar--filme', !!area.querySelector('.inst__filme'));
    if (passos[n] === INSTALAR) pararFilme = tocarInstalar(area);
    if (passos[n] === INSTALAR) rotular();
  }
  function rotular() {
    const comToque = passos[n] === INSTALAR && instalaComToque();
    q('[data-ent-seguir] .rot').textContent = n === 0 ? 'Conhecer o Vard' : comToque ? 'Instalar o Vard' : !ultimo() ? 'Continuar' : rever ? 'Concluir' : 'Criar minha conta';
    const outro = q('[data-ent-outro]');
    outro.textContent = comToque ? 'Continuar sem instalar' : !rever && (ultimo() || (n === 0 && !contaNova)) ? 'Já tenho conta' : '';
    outro.hidden = !outro.textContent;
    el.classList.toggle('ent--comoutro', !outro.hidden);
  }
  function ir(para, { foco = true } = {}) {
    if (para < 0 || para >= passos.length) return;
    vez += 1;
    tempos.forEach(clearTimeout); tempos.clear();
    pararFilme();
    rolagem?.cancel(); rolagem = null;
    n = para;
    const p = passos[n];
    if (!rever) contarUso(`tour.passo${n + 1}`);
    el.dataset.passo = p.id;
    el.classList.remove('ent--fala', 'ent--anotou', 'ent--lancou');
    el.querySelectorAll('.ent__fala').forEach((f, i) => { f.inert = i !== n; f.toggleAttribute('aria-hidden', false); if (i !== n) f.setAttribute('aria-hidden', 'true'); f.dataset.lugar = i < n ? 'foi' : i > n ? 'vem' : 'agora'; });
    comTela.forEach((x) => {
      const lugar = passos.indexOf(x) < n ? 'foi' : x === p ? 'agora' : 'vem';
      q(`[data-tela=${x.id}]`).dataset.lugar = n === 0 && x === comTela[0] ? 'agora' : lugar; // na primeira cena ele já mostra a Carteira
      const s = q(`[data-solto=${x.id}]`); s.dataset.lugar = lugar; s.inert = x !== p;
    });
    q('.ent__instalar').inert = p !== INSTALAR;
    el.querySelectorAll('.ent__trilho i').forEach((i, k) => i.classList.toggle('feito', k <= n));
    q('.ent__trilho').setAttribute('aria-label', `Passo ${n + 1} de ${passos.length}`);
    q('[data-ent-voltar]').hidden = n === 0;
    const lancar = q('[data-lancar-demo]');
    if (lancar) { lancar.disabled = false; lancar.querySelector('.rot').textContent = 'Lançar'; }
    rotular();
    medir();
    AO_CHEGAR[p.id]?.();
    caber(); // de novo: a cena pode ter mudado a altura do cartão que salta
    if (foco) q(`[data-fala="${n}"] h1`).focus({ preventScroll: true });
  }

  function fechar(fim) {
    if (andando) return;
    andando = true;
    vez += 1;
    if (contaNova) { try { localStorage.removeItem(FALTA); } catch { /* sem armazenamento */ } }
    pararInstalar(); pararFilme();
    document.removeEventListener('keydown', tecla, true);
    removeEventListener('resize', medir);
    document.documentElement.classList.remove('com-guia');
    aberta = null;
    fim?.();
    el.classList.add('entrada--sai');
    setTimeout(() => el.remove(), calmo() ? 0 : 420);
  }

  const pular = () => { if (!rever) contarUso('tour.pulou'); fechar(rever && !contaNova ? null : aoCriar); };
  const tecla = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pular(); }
    else if (e.key === 'ArrowRight') ir(n + 1);
    else if (e.key === 'ArrowLeft') ir(n - 1);
    else if (e.key === 'Tab') {
      const nele = [...el.querySelectorAll('button:not([hidden])')].filter((x) => !x.closest('[inert]'));
      const ponta = e.shiftKey ? nele[0] : nele.at(-1);
      if (document.activeElement === ponta || !el.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? nele.at(-1) : nele[0]).focus(); }
    }
  };
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-ent-seguir')) {
      if (passos[n] === INSTALAR && instalaComToque()) { if (await instalarComAviso()) { dispensarInstalar(true); ir(n + 1); } else mostrarInstalar(); } else if (ultimo()) { if (!rever) contarUso('tour.fim'); fechar(aoCriar); } else ir(n + 1);
    } else if (b.hasAttribute('data-ent-voltar')) ir(n - 1);
    else if (b.hasAttribute('data-ent-pular')) pular();
    else if (b.hasAttribute('data-ent-outro')) { if (passos[n] === INSTALAR && instalaComToque()) ir(n + 1); else fechar(aoEntrar); }
    else if (b.dataset.qual) { qual = b.dataset.qual; mostrarInstalar(); }
    else if (b.hasAttribute('data-falar-demo')) falar();
    else if (b.dataset.cartaoDemo) { vez += 1; verCartao(Number(b.dataset.cartaoDemo)); }
    else if (b.hasAttribute('data-lancar-demo')) { el.classList.add('ent--lancou'); b.querySelector('.rot').textContent = 'Lançado'; b.disabled = true; }
    else if (b.dataset.salario) { vez += 1; verSalario(Number(b.dataset.salario)); }
    else if (b.dataset.extra) { vez += 1; verSalario(salario, extra === b.dataset.extra ? 'nada' : b.dataset.extra); }
    else if (b.dataset.sobra) { vez += 1; verSobra(Number(b.dataset.sobra)); }
    else if (b.dataset.fatia) { vez += 1; verFatia(Number(b.dataset.fatia)); }
    else if (b.dataset.ver) { vez += 1; verPainel(b.dataset.ver); }
    else if (b.dataset.mes) { vez += 1; verMes(Number(b.dataset.mes)); }
  });

  // passar com o dedo: o celular e a fala andam junto, e soltar decide
  let g = null;
  el.addEventListener('touchstart', (e) => {
    const { clientX: x, clientY: y } = e.touches[0];
    g = e.touches.length === 1 && (instalado() || (x > 20 && x < innerWidth - 20)) ? { x, y, t: e.timeStamp, dx: 0, anda: false } : null;
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!g) return;
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
    if (!g.anda) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
      if (Math.abs(dx) < 10) return;
      g.anda = true;
      el.classList.add('ent--dedo');
    }
    if (e.cancelable) e.preventDefault();
    const tem = passos[n + (dx < 0 ? 1 : -1)];
    g.dx = dx * (tem ? 1 : 0.2);
    el.style.setProperty('--dx', `${g.dx * 0.5}px`);
  }, { passive: false });
  const soltar = (e) => {
    const f = g;
    g = null;
    if (!f?.anda) return;
    el.classList.remove('ent--dedo');
    el.style.setProperty('--dx', '0px');
    const longe = Math.abs(f.dx) > innerWidth * 0.22, veloz = Math.abs(f.dx) > 30 && Math.abs(f.dx) / Math.max(1, e.timeStamp - f.t) > 0.4;
    const para = n + (f.dx < 0 ? 1 : -1);
    if (e.type === 'touchend' && (longe || veloz) && passos[para]) ir(para);
  };
  el.addEventListener('touchend', soltar);
  el.addEventListener('touchcancel', soltar);

  const pararInstalar = aoPoderInstalar(mostrarInstalar);
  document.addEventListener('keydown', tecla, true);
  document.documentElement.classList.add('com-guia');
  ir(0, { foco: false });
  mostrarInstalar();
  // sem a foto da tela que o resto do app usa na troca: com ela o celular em 3D tremia
  ligarBotaoTema(el, { direto: true });
  document.body.append(el);
  addEventListener('resize', medir);
  document.fonts?.ready.then(() => el.isConnected && medir());
  aberta = el;
  // com a cena da abertura, a palavra "Vard" pousa no alto; só então a cena começa
  fimDaAbertura().then(() => requestAnimationFrame(() => el.classList.add('ent--viva')));
}
