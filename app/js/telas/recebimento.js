// Folha de uma entrada calculada pelo simulador (salário, vale, férias, 13º, bônus):
// efetivar quando cai, mudar valor, data ou conta e ver o que sobra dela. Usada
// pela Carteira, pelo Extrato e pelo Calendário. Cálculo e casamento com lançamentos em motor/recebimentos.js.
import { html, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { campoLista, campoMoeda, folhaForm, topoFolha, formatarDigitacao } from '../ui/campos.js';
import { contaDoSaldo } from './projecao-saldos.js';
import { entradasDoTrabalho, marcarRecebido, saldosDoMes } from '../motor/recebimentos.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { ehCofrinho } from '../motor/contas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { dataBR, dataISO, nomeMes, diasNoMes } from '../motor/datas.js';
import { gravarMudancas, gravarRaiz } from '../dados/gravacao.js';
import { verMesNoSalario } from './salario.js';

const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Abre a entrada `tipo` do mês. `aoMudar()` redesenha a tela depois de gravar. */
export function abrirRecebimento(dados, { ano, mes, tipo, aoMudar, sobre = false }) {
  const achar = () => entradasDoTrabalho(dados, ano, mes).lista.find((r) => r.tipo === tipo);
  const r = achar();
  if (!r) return;
  const jaDevia = r.data <= inicioDoDia(new Date());
  const agora = new Date();
  const noMes = ano * 12 + mes <= agora.getFullYear() * 12 + agora.getMonth();
  const contas = dados.contas.filter((c) => !ehCofrinho(c));
  // a conta em que o último salário caiu
  const contaDeSempre = () => dados.lancamentos.filter((l) => l.recebimento && l.recebimento !== 'outro' && contas.some((c) => c.id === l.contaId))
    .sort((a, b) => Number(b.id) - Number(a.id))[0]?.contaId || contas[0]?.id;
  const saldo = saldosDoMes(dados, ano, mes).find((s) => s.tipo === tipo);

  const resumo = () => html`
    ${topoFolha(r.nome)}
    <div class="folha__valor entra">${valorGrande(r.valor)}</div>
    <p class="ini-explica">${r.recebido ? `Você marcou que caiu${r.marcado ? ` em ${r.marcado}` : ''}.` : jaDevia ? `Era para cair em ${r.data.getDate()} de ${nomeMes(r.data.getMonth())}. Já está na conta?` : `Cai em ${r.data.getDate()} de ${nomeMes(r.data.getMonth())}. O valor vem do seu simulador e já está no extrato.`}</p>
    ${saldo ? contaDoSaldo(saldo) : ''}
    <div class="folha__acoes">
      ${r.recebido ? html`<button type="button" class="botao botao--vidro" data-desmarcar><span class="rot">Ainda não caiu</span></button>` : html`
        ${noMes ? html`<button type="button" class="botao botao--branco" data-lancar>${icone('pagar', 18)}<span class="rot">Efetivar: já recebi</span></button>` : ''}
        <button type="button" class="botao botao--vidro" data-mudar>${icone('editar', 18)}<span class="rot">Editar valor, data ou conta</span></button>
        ${jaDevia ? html`<button type="button" class="botao botao--vidro" data-incluso><span class="rot">Já está no saldo da conta</span></button>` : ''}`}
      <button type="button" class="botao botao--fantasma" data-salario>${icone('dinheiro', 18)}<span class="rot">Ver o cálculo no Simulador</span></button>
    </div>`;

  // Efetivar soma no saldo da conta; editar só troca o previsto deste mês.
  const formulario = (id) => {
    const dia = id === 'receber' && !jaDevia ? agora : r.data;
    return folhaForm(id, id === 'receber' ? `Efetivar ${r.nome.toLowerCase()}` : `Editar ${r.nome.toLowerCase()}`, html`
    ${campoMoeda('valor', id === 'receber' ? 'Quanto caiu' : 'Valor previsto', r.valor)}
    <label class="campo"><span>${id === 'receber' ? 'Dia em que caiu' : 'Dia em que cai'}</span><input type="date" name="data" value="${dataISO(dia)}" min="${dataISO(new Date(ano, mes, 1))}" max="${dataISO(new Date(ano, mes, diasNoMes(ano, mes)))}"></label>
    ${campoLista('contaId', 'Em qual conta', contas.map((c) => [c.id, c.nome]), contaDeSempre())}`, { botao: id === 'receber' ? 'Somar no saldo' : 'Salvar', intro: id === 'receber' ? '' : 'Vale só para este mês. Para voltar ao valor calculado, apague o lançamento.' });
  };

  const folha = abrirFolha(resumo(), {
    rotulo: r.nome,
    sobre,
    aoClicar: async (e, fl) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-lancar')) fl.avancar(formulario('receber'));
      else if (b.hasAttribute('data-mudar')) fl.avancar(formulario('mudar'));
      else if (b.hasAttribute('data-salario')) {
        estado.ano = r.holerite.ano; estado.mes = r.holerite.mes;
        verMesNoSalario();
        fl.fechar();
        location.hash = '#/salario';
      } else if (b.hasAttribute('data-incluso') || b.hasAttribute('data-desmarcar')) {
        const data = b.hasAttribute('data-incluso') ? dataBR(r.data) : null;
        await gravar(b, () => gravarRaiz(dados, { recebimentos: marcarRecebido(dados.recebimentos, ano, mes, tipo, data) }), data ? `${r.nome} recebido.` : 'Voltou para a receber.');
      }
    },
  });
  async function gravar(botao, acao, mensagem) {
    botao.disabled = true;
    try { await acao(); avisar(mensagem, 'sucesso'); folha.fechar(); aoMudar?.(); } catch (erro) {
      console.error('Norte: falha ao gravar', erro);
      avisar('Não foi possível salvar. Nada foi alterado; confira a conexão.', 'erro');
      botao.disabled = false;
    }
  }
  folha.corpo.addEventListener('input', (e) => formatarDigitacao(e.target));
  folha.corpo.addEventListener('submit', (e) => {
    e.preventDefault();
    const el = e.target.elements;
    const efetivar = e.target.dataset.formFolha === 'receber';
    const [a, m, d] = (el.data.value || '').split('-').map(Number);
    if (a !== ano || m !== mes + 1) { avisar(`Escolha um dia de ${nomeMes(mes)}.`, 'erro'); return; }
    const data = dataBR(new Date(a, m - 1, d));
    const novo = criarLancamento({
      natureza: 'Receita', descricao: r.nome, valor: paraNumero(el.valor.value), categoria: 'Salário', contaId: el.contaId.value,
      dataLancamento: data, vencimento: data, pago: efetivar, compoeResumo: false,
    }, { perfil: dados.perfil });
    if (novo.erro) { avisar(novo.erro, 'erro'); return; }
    novo.docs[0].recebimento = tipo;
    gravar(e.target.querySelector('[type=submit]'), () => gravarMudancas(dados, { docs: novo.docs }), efetivar ? `${r.nome} somado no saldo.` : `${r.nome} atualizado no extrato.`);
  });
}
