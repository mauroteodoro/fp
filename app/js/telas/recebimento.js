// Folha de uma entrada calculada pelo simulador (salário, vale, férias, 13º, bônus):
// dizer que caiu, mudar o valor no Salário ou ver a conta. Usada pelo Início e
// pelo Extrato. Cálculo e casamento com lançamentos em motor/recebimentos.js.
import { html, avisar } from '../ui/dom.js';
import { icone } from '../ui/icones.js';
import { valorGrande } from '../ui/valores.js';
import { abrirFolha } from '../ui/folha.js';
import { estado } from '../ui/estado.js';
import { campoLista, campoMoeda, folhaForm, topoFolha, formatarDigitacao } from '../ui/campos.js';
import { entradasDoTrabalho, marcarRecebido } from '../motor/recebimentos.js';
import { criarLancamento } from '../motor/lancamentos.js';
import { ehCofrinho } from '../motor/contas.js';
import { paraNumero } from '../motor/dinheiro.js';
import { dataBR, nomeMes } from '../motor/datas.js';
import { gravarMudancas, gravarRaiz } from '../dados/gravacao.js';
import { verMesNoSalario } from './salario.js';

const inicioDoDia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Abre a entrada `tipo` do mês. `aoMudar()` redesenha a tela depois de gravar. */
export function abrirRecebimento(dados, { ano, mes, tipo, aoMudar, sobre = false }) {
  const achar = () => entradasDoTrabalho(dados, ano, mes).lista.find((r) => r.tipo === tipo);
  const r = achar();
  if (!r) return;
  const jaDevia = r.data <= inicioDoDia(new Date());
  const contas = dados.contas.filter((c) => !ehCofrinho(c));

  const resumo = () => html`
    ${topoFolha(r.nome)}
    <div class="folha__valor entra">${valorGrande(r.valor)}</div>
    <p class="ini-explica">${r.recebido ? `Você marcou que caiu${r.marcado ? ` em ${r.marcado}` : ''}.` : jaDevia ? `Era para cair em ${r.data.getDate()} de ${nomeMes(r.data.getMonth())}. Já está na conta?` : `Cai em ${r.data.getDate()} de ${nomeMes(r.data.getMonth())}. O valor vem do seu simulador.`}</p>
    <div class="folha__acoes">
      ${r.recebido ? html`<button type="button" class="botao botao--vidro" data-desmarcar><span class="rot">Ainda não caiu</span></button>` : jaDevia ? html`
        <button type="button" class="botao botao--branco" data-incluso>${icone('pagar', 18)}<span class="rot">Sim, e o saldo já conta com ele</span></button>
        <button type="button" class="botao botao--vidro" data-lancar>${icone('mais', 18)}<span class="rot">Sim, somar numa conta</span></button>` : ''}
      <button type="button" class="botao ${jaDevia || r.recebido ? 'botao--fantasma' : 'botao--vidro'}" data-salario>${icone('dinheiro', 18)}<span class="rot">Ver o cálculo ou mudar o valor</span></button>
    </div>`;

  const lancar = () => folhaForm('receber', `${r.nome} na conta`, html`
    ${campoMoeda('valor', 'Quanto caiu', r.valor)}
    ${campoLista('contaId', 'Em qual conta', contas.map((c) => [c.id, c.nome]), contas[0]?.id)}`, { botao: 'Somar no saldo' });

  const folha = abrirFolha(resumo(), {
    rotulo: r.nome,
    sobre,
    aoClicar: async (e, fl) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-lancar')) fl.avancar(lancar());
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
    const novo = criarLancamento({
      natureza: 'Receita', descricao: r.nome, valor: paraNumero(el.valor.value), categoria: 'Salário', contaId: el.contaId.value,
      dataLancamento: dataBR(r.data), vencimento: dataBR(r.data), pago: true, compoeResumo: false,
    }, { perfil: dados.perfil });
    if (novo.erro) { avisar(novo.erro, 'erro'); return; }
    novo.docs[0].recebimento = tipo;
    gravar(e.target.querySelector('[type=submit]'), () => gravarMudancas(dados, { docs: novo.docs }), `${r.nome} somado no saldo.`);
  });
}
