// O Banco Central respondido pelo próprio teste (valores inventados só para o teste).
const VALORES = { 432: '10.00', 4389: '9.90', 13522: '4.00', 195: '0.6000' };
const CABECALHOS = { 'access-control-allow-origin': '*' };

/** `modo()` diz, a cada consulta, se o BCB responde: 'ok', 'erro' (página de erro) ou uma lista de séries que falham. */
const taxasFalsas = (ctx, modo = () => 'ok') => ctx.route('https://api.bcb.gov.br/**', (r) => {
  const n = r.request().url().match(/sgs\.(\d+)/)[1];
  const m = modo(n);
  if (m === 'erro' || (Array.isArray(m) && m.includes(n))) return r.fulfill({ contentType: 'text/html', headers: CABECALHOS, body: '<html>erro</html>' });
  return r.fulfill({ contentType: 'application/json', headers: CABECALHOS, body: JSON.stringify([{ data: '21/12/2026', valor: VALORES[n] }]) });
});
module.exports = { taxasFalsas };
