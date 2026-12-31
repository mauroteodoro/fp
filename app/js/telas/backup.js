// Backup: baixar os dados (cópia completa ou planilha) e voltar a um checkpoint,
// mostrado como as fases de um jogo. Pontos e medalhas ficam em telas/conquistas.js.
import { contar } from '../dados/uso.js';
import { html, montar, avisar } from '../ui/dom.js';
import { vazio } from '../ui/vazio.js';
import { icone } from '../ui/icones.js';
import { abrirFolha } from '../ui/folha.js';
import { topoFolha } from '../ui/campos.js';
import { semInternet, faltaInternet } from '../ui/rede.js';
import { planilha } from '../motor/conquistas.js';
import { listarBackups, criarBackupManual, apagarBackup, restaurarBackup, montarSnapshot, NOME_BACKUP_NORTE } from '../dados/gravacao.js';

async function baixar(nome, conteudo, tipo) {
  const arquivo = new File([conteudo], nome, { type: tipo });
  // no iPhone, a folha de compartilhar é o jeito de guardar em Arquivos
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); return 'compartilhado'; } catch (e) { if (e.name === 'AbortError') return 'cancelado'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'baixado';
}

/** O botão diz o que está fazendo, e no fim o app conta o que aconteceu. */
async function baixarAvisando(botao, gerar) {
  const rotulo = botao.querySelector('.rot'), antes = rotulo.textContent;
  botao.disabled = true;
  rotulo.textContent = 'Preparando o arquivo…';
  try {
    await new Promise((r) => { setTimeout(r, 60); }); // o texto aparece antes do trabalho
    const [nome, conteudo, tipo] = gerar();
    const como = await baixar(nome, conteudo, tipo);
    if (como !== 'cancelado') contar('acao.backup');
    if (como !== 'cancelado') avisar(como === 'baixado' ? `${nome} está nos seus downloads.` : 'Arquivo pronto.', 'sucesso');
  } catch {
    avisar('Não deu para gerar o arquivo. Tente de novo.', 'erro');
  } finally {
    botao.disabled = false;
    rotulo.textContent = antes;
  }
}

export function montarBackup(alvo, dados) {
  const raiz = document.createElement('div');
  alvo.replaceChildren(raiz);
  let lista = null;
  let ocupado = false;

  const desenhar = () => {
    montar(raiz, html`
    <section class="extrato bkp">
      <header class="extrato__topo"><h1 class="extrato__titulo">Backup</h1></header>

      <div class="col"><h2 class="cat-sub">Checkpoints</h2>
      <button type="button" class="botao botao--branco" data-criar>${icone('mais', 18)}<span class="rot">Salvar checkpoint agora</span></button>
      ${!lista ? html`<p class="ini-nota">${semInternet() ? 'Sem internet. Seus checkpoints aparecem quando ela voltar; baixar os dados funciona.' : 'Carregando…'}</p>` : !lista.length ? vazio({ ic: 'guardar', titulo: 'Um ponto para voltar', texto: 'Nenhum checkpoint ainda. Salve o primeiro antes de uma mudança grande.' })
      : html`<ol class="bkp-trilha">${lista.map((b, i) => html`<li>
          <span class="bkp-no">${lista.length - i}</span>
          <button type="button" class="bkp-ponto" data-ver="${b.id}"><span><b>${b.data || '—'}</b><small>${b.nome} · ${b.resumo?.despesas ?? '?'} lançamentos · ${b.resumo?.contas ?? '?'} contas</small></span>${icone('seta', 16)}</button></li>`)}</ol>`}

      </div><div class="col col--b"><h2 class="cat-sub">Baixar</h2>
      <button type="button" class="botao botao--vidro" data-planilha>${icone('externo', 18)}<span class="rot">Planilha dos lançamentos (Excel)</span></button>
      <button type="button" class="botao botao--vidro" data-copia>${icone('documento', 18)}<span class="rot">Cópia completa dos dados</span></button></div>
    </section>`);
  };

  const carregar = async () => {
    if (semInternet()) { addEventListener('online', () => { if (raiz.isConnected) { desenhar(); carregar(); } }, { once: true }); return; }
    try { lista = await listarBackups(dados.uid); } catch (e) { console.error(e); lista = []; avisar('Não consegui ler os checkpoints.', 'erro'); }
    desenhar();
  };

  function ver(b) {
    let confirmando = '';
    const folha = abrirFolha(html`${topoFolha('Checkpoint')}
      <p class="folha__titulo">${b.data}</p>
      <p class="suave">${b.nome} · ${b.resumo?.despesas ?? '?'} lançamentos</p>
      <p class="suave">Ao voltar, lançamentos, categorias, perfil, holerite, metas e cartões ficam como estavam neste ponto. Os saldos iniciais das contas não mudam. Antes, o app salva o estado de agora, para você poder desfazer.</p>
      <div class="folha__acoes">
        <button type="button" class="botao botao--branco" data-voltar>${icone('repetir', 18)}<span class="rot">Voltar para este ponto</span></button>
        ${b.nome === NOME_BACKUP_NORTE ? html`<p class="ini-nota">Este é o primeiro de todos e não pode ser apagado.</p>` : html`<button type="button" class="botao botao--fantasma botao--perigo" data-apagar>${icone('lixeira', 16)}<span class="rot">Apagar checkpoint</span></button>`}
      </div>`, {
      rotulo: 'Checkpoint',
      aoClicar: async (e) => {
        const bt = e.target.closest('button[data-voltar], button[data-apagar]');
        if (!bt || ocupado) return;
        const acao = bt.hasAttribute('data-voltar') ? 'voltar' : 'apagar';
        if (confirmando !== acao) { confirmando = acao; bt.querySelector('.rot').textContent = acao === 'voltar' ? 'Tocar de novo para voltar' : 'Tocar de novo para apagar'; return; }
        if (faltaInternet('Precisa de internet para isso.')) return;
        ocupado = true; bt.disabled = true;
        try {
          if (acao === 'voltar') {
            await restaurarBackup(dados, b.id);
            avisar('Voltamos no tempo. Recarregando…', 'sucesso');
            setTimeout(() => location.reload(), 900);
          } else { await apagarBackup(dados, b.id); folha.fechar(); await carregar(); }
        } catch (erro) {
          console.error('Norte: falha no checkpoint', erro);
          avisar('Não deu certo. Confira a conexão e tente de novo.', 'erro');
          bt.disabled = false;
        } finally { ocupado = false; }
      },
    });
  }

  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const hoje = new Date();
    const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    if (b.dataset.ver) ver(lista.find((x) => String(x.id) === b.dataset.ver));
    else if (b.hasAttribute('data-planilha')) baixarAvisando(b, () => [`vard-lancamentos-${dia}.csv`, planilha(dados), 'text/csv']);
    else if (b.hasAttribute('data-copia')) baixarAvisando(b, () => [`vard-copia-${dia}.json`, JSON.stringify(montarSnapshot(dados), null, 2), 'application/json']);
    else if (b.hasAttribute('data-criar') && !ocupado) {
      if (faltaInternet('Salvar um checkpoint precisa de internet.')) return;
      ocupado = true; b.disabled = true;
      try { await criarBackupManual(dados); contar('acao.backup'); avisar('Checkpoint salvo!', 'sucesso'); await carregar(); } catch (erro) {
        console.error('Norte: falha ao criar checkpoint', erro);
        avisar('Não foi possível salvar o checkpoint.', 'erro');
        b.disabled = false;
      } finally { ocupado = false; }
    }
  });
  desenhar();
  carregar();
}
