// Explicação matemática dos valores
'use strict';

// ===================== SISTEMA DE EXPLICAÇÃO MATEMÁTICA =====================
window.mathReal = { desp: 0, vale: {}, sal: {}, geral: {} };

window.mostrarExplicacao = function(alvo) {
    // 🎯 Hoje o único contexto é o REAL. O parâmetro `isProj` foi
    //    removido junto com `window.mathProj` (eram código morto).
    //    Se um dia houver contexto projetado, o parâmetro volta.
    let math = window.mathReal;
    let obj = math[alvo];
    if (!obj) return;
    let html = '';
    let titulo = '';

    // 🎯 Gera a barra de consumo + explicação — usada nos cards de Salário e Vale.
    // Mostra visualmente quanto do disponível (base + receitas) já foi gasto,
    // no mesmo esquema de cores do card real (verde/âmbar/vermelho).
    const gerarBlocoConsumo = (base, rec, desp) => {
        const disponivel = base + rec;
        if (disponivel <= 0 && desp <= 0) return '';
        const pct = disponivel > 0 ? Math.min(100, (desp / disponivel) * 100) : 0;
        const pctTexto = Math.round(pct);
        let corBarra, corTexto;
        if (pct >= 90) { corBarra = 'bg-gradient-to-r from-[#E11D48] to-[#BE123C]'; corTexto = 'text-[#E11D48]'; }
        else if (pct >= 70) { corBarra = 'bg-gradient-to-r from-[#D97706] to-[#B45309]'; corTexto = 'text-[#D97706]'; }
        else { corBarra = 'bg-gradient-to-r from-[#059669] to-[#047857]'; corTexto = 'text-[#059669]'; }

        return `
            <div class="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div class="space-y-0.5 text-[11px]">
                    ${base > 0 ? `<div class="flex justify-between"><span class="text-slate-500">Base</span><span class="font-semibold text-slate-700 dark:text-gray-300">${formatMoeda(base)}</span></div>` : ''}
                    <div class="flex justify-between"><span class="text-slate-500">Receitas</span><span class="font-semibold text-green-600 dark:text-green-500">+ ${formatMoeda(rec)}</span></div>
                    <div class="flex justify-between pt-1 mt-1 border-t border-slate-200 dark:border-slate-700"><span class="text-slate-700 dark:text-gray-200 font-bold">Disponível</span><span class="font-bold text-slate-800 dark:text-gray-100">${formatMoeda(disponivel)}</span></div>
                </div>
                <div class="flex justify-between items-center mb-1.5 mt-3">
                    <span class="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Consumo</span>
                    <span class="text-xs font-bold ${corTexto}">${pctTexto}%</span>
                </div>
                <div class="w-full h-1.5 bg-slate-100 dark:bg-[#1a2639] rounded-full overflow-hidden">
                    <div class="h-full ${corBarra} rounded-full transition-all duration-700" style="width: ${pct}%"></div>
                </div>
                <p class="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    Gasto de <strong class="text-slate-700 dark:text-gray-200">${formatMoeda(desp)}</strong> de <strong class="text-slate-700 dark:text-gray-200">${formatMoeda(disponivel)}</strong>.
                </p>
            </div>
        `;
    };

    if(alvo === 'desp') {
        titulo = `Despesas do Mês`;
        html = `
            <p class="text-xs text-slate-500 dark:text-slate-400 pb-2 leading-relaxed">Este card mostra o total consolidado de <strong>todas</strong> as despesas do mês, independente da origem (Salário ou Vale). Serve como referência geral do quanto o mês consumiu.</p>
            <div class="flex justify-between items-center py-2 border-t border-slate-200 dark:border-slate-700">
                <span class="font-medium text-slate-500">Soma das despesas no mês:</span> 
                <span class="font-bold text-red-500">${formatMoeda(obj)}</span>
            </div>
        `;
    } else if (alvo === 'vale') {
        titulo = `Cálculo: Saldo do Vale`;
        const ajVale = obj.ajuste || 0;
        const temAjusteVale = Math.abs(ajVale) > 0.005;
        html = `
            ${obj.base > 0 ? `<div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Valor Base (Holerite):</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(obj.base)}</span></div>` : ''}
            <div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Receitas Adicionais:</span> <span class="font-bold text-green-500">+ ${formatMoeda(obj.rec)}</span></div>
            <div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700 pb-2.5"><span class="font-medium text-slate-500">Despesas do Vale:</span> <span class="font-bold text-red-500">- ${formatMoeda(obj.desp)}</span></div>
            <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">${temAjusteVale ? 'Saldo Atual (após ajuste):' : 'Saldo Atual:'}</span> <span class="font-extrabold text-slate-900 dark:text-cyan-400">${formatMoeda(obj.total)}</span></div>
            ${gerarBlocoConsumo(obj.base, obj.rec, obj.desp)}
        `;
    } else if (alvo === 'sal') {
        titulo = `Cálculo: Saldo do Salário`;
        if (obj.override !== null && obj.override !== undefined) {
            const ov = obj.override;
            const temAnterior = (ov.valorAnterior !== null && ov.valorAnterior !== undefined);
            html = `
                <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">Saldo reajustado manualmente em <strong class="text-slate-700 dark:text-gray-200">${ov.data || ''}</strong>.</p>
                <div class="flex justify-between items-center py-1 mt-1"><span class="font-medium text-slate-500">Valor Fixado:</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(ov.valor)}</span></div>
                <div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Receitas Adicionais:</span> <span class="font-bold text-green-500">+ ${formatMoeda(ov.recApos || 0)}</span></div>
                <div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700 pb-2.5"><span class="font-medium text-slate-500">Despesas Subtraídas:</span> <span class="font-bold text-red-500">- ${formatMoeda(ov.despApos || 0)}</span></div>
                <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">Saldo Atual (após ajuste):</span> <span class="font-extrabold text-amber-600 dark:text-amber-400">${formatMoeda(obj.total)}</span></div>
                ${gerarBlocoConsumo(obj.base, obj.rec, obj.desp)}
            `;
        } else {
            const ajSal = obj.ajuste || 0;
            const temAjusteSal = Math.abs(ajSal) > 0.005;
            // 🐛 Correção: o `obj.total` JÁ INCLUI o ajuste (`+ajusteSalario`),
            //    mas a linha do ajuste ficava invisível — o usuário via
            //    3 valores, somava na cabeça e chegava a um resultado que
            //    não batia com o total. Agora exibimos a linha "Ajustes"
            //    (com cor e sinal corretos) sempre que ela for ≠ 0, e a
            //    borda de separação migra pra ela para o fechamento
            //    visual da conta continuar limpo.
            html = `
                ${obj.base > 0 ? `<div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Valor Base (Holerite):</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(obj.base)}</span></div>` : ''}
                <div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Receitas Adicionais:</span> <span class="font-bold text-green-500">+ ${formatMoeda(obj.rec)}</span></div>
                <div class="flex justify-between items-center py-1${!temAjusteSal ? ' border-b border-slate-200 dark:border-slate-700 pb-2.5' : ''}"><span class="font-medium text-slate-500">Despesas Subtraídas:</span> <span class="font-bold text-red-500">- ${formatMoeda(obj.desp)}</span></div>
                ${temAjusteSal ? `<div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700 pb-2.5"><span class="font-medium text-slate-500">Ajustes:</span> <span class="font-bold ${ajSal > 0 ? 'text-green-500' : 'text-red-500'}">${ajSal > 0 ? '+' : '-'} ${formatMoeda(Math.abs(ajSal))}</span></div>` : ''}
                <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">${temAjusteSal ? 'Saldo Atual (após ajuste):' : 'Saldo Atual:'}</span> <span class="font-extrabold text-slate-900 dark:text-cyan-400">${formatMoeda(obj.total)}</span></div>
                ${gerarBlocoConsumo(obj.base, obj.rec, obj.desp)}
            `;
        }
    } else if (alvo === 'geral') {
        titulo = `Cálculo: Saldo Total`;
        // 🎯 Quando o usuário não recebe vale (ou está em PJ), o
        //    bucket "Vale" é inexistente — a linha "Saldo do Vale"
        //    some do modal, e o único componente exibido é o
        //    Salário. Isso alinha o modal com o layout do Resumo,
        //    que também não mostra o card de Vale nesse perfil.
        const temValeBucket = (meuPerfil.temVale !== 'Não') && (meuPerfil.regime !== 'PJ');
        const saldoSalBucket = math.sal.total;
        const saldoValeBucket = math.vale.total;
        if (temValeBucket) {
            html = `
                <div class="flex justify-between items-center py-1.5"><span class="font-medium text-slate-500">Saldo do Salário:</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(saldoSalBucket)}</span></div>
                <div class="flex justify-between items-center py-1.5 border-b border-slate-200 dark:border-slate-700 pb-2.5"><span class="font-medium text-slate-500">Saldo do Vale:</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(saldoValeBucket)}</span></div>
                <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">Saldo Final:</span> <span class="font-extrabold text-slate-900 dark:text-cyan-400">${formatMoeda(obj.total)}</span></div>
            `;
        } else {
            // 🎯 Regime sem vale: o modal NÃO tenta decompor quando
            //    há override — o valor fixado ignora base, receitas
            //    e ajustes por definição. Mostrar "Ajustes: +R$ X"
            //    ao lado de um "Saldo Final" que os ignora confunde.
            //
            //    Duas apresentações possíveis:
            //      • SEM override → decompõe normal (base + rec − desp + ajustes)
            //      • COM override → só a linha "Valor Fixado" + Saldo Final
            const overrideSalObj = math.sal.override;
            const temOverride = overrideSalObj && typeof overrideSalObj === 'object' && overrideSalObj.valor !== undefined;

            if (temOverride) {
                const dataOv = overrideSalObj.data || '';
                const ehLegado = overrideSalObj._legado === true;
                const totalExibido = temValeBucket ? obj.total : math.sal.total;
                html = `
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pb-2">
                        Saldo reajustado manualmente${dataOv ? ' em ' + dataOv : ''}. O valor fixado substitui o cálculo automático até você restaurar.
                    </p>
                    ${ehLegado ? '<p class="text-[10.5px] text-amber-600 dark:text-amber-400 leading-relaxed pb-2">⚠️ Valor de versão anterior. Use <strong>Restaurar</strong> e refaça o ajuste para visualizar datas e valores anteriores.</p>' : ''}
                    <div class="flex justify-between items-center py-1.5 mt-1"><span class="font-medium text-slate-500">Valor Fixado:</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(overrideSalObj.valor)}</span></div>
                    <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">Saldo Final:</span> <span class="font-extrabold text-slate-900 dark:text-cyan-400">${formatMoeda(totalExibido)}</span></div>
                `;
            } else {
                const ajGeral = obj.ajuste || 0;
                const temAjusteGeral = Math.abs(ajGeral) > 0.005;
                html = `
                    ${obj.base > 0 ? `<div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Valor Base (Holerite):</span> <span class="font-bold text-slate-800 dark:text-gray-200">${formatMoeda(obj.base)}</span></div>` : ''}
                    <div class="flex justify-between items-center py-1"><span class="font-medium text-slate-500">Receitas Adicionais:</span> <span class="font-bold text-green-500">+ ${formatMoeda(obj.rec)}</span></div>
                    <div class="flex justify-between items-center py-1${!temAjusteGeral ? ' border-b border-slate-200 dark:border-slate-700 pb-2.5' : ''}"><span class="font-medium text-slate-500">Despesas Subtraídas:</span> <span class="font-bold text-red-500">- ${formatMoeda(obj.desp)}</span></div>
                    ${temAjusteGeral ? `<div class="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700 pb-2.5"><span class="font-medium text-slate-500">Ajustes:</span> <span class="font-bold ${ajGeral > 0 ? 'text-green-500' : 'text-red-500'}">${ajGeral > 0 ? '+' : '-'} ${formatMoeda(Math.abs(ajGeral))}</span></div>` : ''}
                    <div class="flex justify-between items-center py-2.5 text-base"><span class="font-bold text-slate-700 dark:text-gray-200">Saldo Final:</span> <span class="font-extrabold text-slate-900 dark:text-cyan-400">${formatMoeda(obj.total)}</span></div>
                `;
            }
        }
    }

    document.getElementById('tituloModalExplicacao').textContent = titulo;
    document.getElementById('corpoModalExplicacao').innerHTML = html;

    window.abrirModalGenerico('modalExplicacao');
}

window.fecharModalExplicacao = function() {
    window.fecharModalGenerico('modalExplicacao');
}
