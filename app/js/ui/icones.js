// Ícones de traço fino (24×24), desenhados no estilo do Norte.
import { seguro } from './dom.js';
import { DESENHOS } from './icones-categorias.js';

const P = {
  calculadora: '<rect x="5" y="3" width="14" height="18" rx="2.500"/><path d="M8.500 7h7M8.500 11.500h.01M12 11.500h.01M15.500 11.500h.01M8.500 16h.01M12 16h.01M15.500 16h.01"/>',
  cartao: '<rect x="2.500" y="5" width="19" height="14" rx="3"/><path d="M2.500 10h19M6 15h4"/>',
  pizza: '<path d="M11 3.2a9 9 0 1 0 9.8 9.8H11z"/><path d="M15 2.8a8 8 0 0 1 6.2 6.2H15z"/>',
  casa: '<path d="m3 10.5 9-7.5 9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9.5 21v-6h5v6"/>',
  garfo: '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 1.5-3.5 4.5-3.5 9H17"/>',
  // de lado: capô, vidros e as duas rodas
  carro: '<path d="M4.7 17H3a1 1 0 0 1-1-1v-3.2c0-.8.6-1.5 1.4-1.7L6 10.5l2.300-3a2 2 0 0 1 1.6-.8h4a2 2 0 0 1 1.6.8l2.6 3.3 2.7.7c.9.2 1.500 1 1.500 1.9V16a1 1 0 0 1-1 1h-1.7M9.3 17h5.400M6 10.5h12M11.500 6.700v3.800"/><circle cx="7" cy="17" r="2.300"/><circle cx="17" cy="17" r="2.300"/>',
  // de frente: o carro chegando, para corridas por aplicativo
  carroApp: '<path d="M4.500 11 6.300 6.200A2 2 0 0 1 8.200 5h7.600a2 2 0 0 1 1.900 1.200L19.500 11"/><rect x="3" y="11" width="18" height="7" rx="2.500"/><path d="M6 18v1.500M18 18v1.500M6.500 14.500h1.500M16 14.500h1.500M10 14.500h4M2 9.500h2M20 9.500h2"/>',
  coracao: '<path d="M12 20.5 4.2 13a5 5 0 0 1 7.1-7.1l.7.7.7-.7A5 5 0 0 1 19.8 13z"/>',
  livro: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 21H20v-3"/>',
  filme: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 4v16M16 4v16M3 9h5M3 15h5M16 9h5M16 15h5"/>',
  sacola: '<path d="M5 8h14l-1 13H6zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>',
  etiqueta: '<path d="M3 11.5V4a1 1 0 0 1 1-1h7.500L21 12.5 12.500 21z"/><path d="M7.500 7.500h.01"/>',
  pata: '<circle cx="6" cy="10" r="2"/><circle cx="10" cy="5.500" r="2"/><circle cx="14" cy="5.500" r="2"/><circle cx="18" cy="10" r="2"/><path d="M12 11c-3 0-5.500 4-5.500 6.500 0 3 3 3 5.500 2 2.500 1 5.500 1 5.500-2C17.500 15 15 11 12 11z"/>',
  presente: '<path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C10 2 5 4 8 7M12 7c2-5 7-3 4 0"/>',
  entrega: '<path d="M3 11h18a9 9 0 0 1-18 0zM8 7c0-1.500 1-1.500 1-3M12 7c0-1.500 1-1.500 1-3M16 7c0-1.500 1-1.500 1-3"/>',
  posto: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M2.500 21h13M4 10h10M14 8h2a2 2 0 0 1 2 2v6.500a1.500 1.500 0 0 0 3 0V8l-3-3"/>',
  grade: '<rect x="4" y="4" width="6" height="6" rx="1.8"/><rect x="14" y="4" width="6" height="6" rx="1.8"/><rect x="4" y="14" width="6" height="6" rx="1.8"/><rect x="14" y="14" width="6" height="6" rx="1.8"/>',
  inicio: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  banco: '<circle cx="12" cy="12" r="9.5"/><path d="M14.700 9.3c-.4-1-1.400-1.500-2.700-1.500-1.500 0-2.600.8-2.600 2 0 2.800 5.500 1.400 5.500 4.300 0 1.300-1.200 2.100-2.900 2.100-1.400 0-2.600-.6-3-1.700M12 6v1.800M12 16.200V18"/>',
  bancoCheio: '<circle cx="12" cy="12" r="10.3" stroke="none"/><path style="fill:none;stroke:var(--noite);stroke-width:1.9" d="M14.700 9.3c-.4-1-1.400-1.500-2.700-1.500-1.500 0-2.600.8-2.600 2 0 2.800 5.500 1.400 5.500 4.300 0 1.300-1.200 2.100-2.900 2.100-1.400 0-2.600-.6-3-1.700M12 6v1.800M12 16.200V18"/>',
  movimentos: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  // cheios: a aba atual da barra de baixo
  movimentosCheio: '<path stroke="none" fill-rule="evenodd" d="M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zm4.500 4.200a.8.8 0 0 0 0 1.600h6.500a.8.8 0 0 0 0-1.600zm0 4a.8.8 0 0 0 0 1.600h6.500a.8.8 0 0 0 0-1.600zm0 4a.8.8 0 0 0 0 1.600h6.500a.8.8 0 0 0 0-1.600zM7 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>',
  dinheiroCheio: '<path stroke="none" fill-rule="evenodd" d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zm8 2.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400zM5.500 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm13 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>',
  carteira: '<rect x="2.5" y="5" width="19" height="15" rx="3"/><path d="M2.5 9.5h19M16 14.5h2"/>',
  investir: '<path d="M3 17.5 9 11.5l4 4 8-8.5"/><path d="M15.5 7H21v5.500"/>',
  planejar: '<circle cx="12" cy="12" r="9.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.6 6.6 0 0 0 11 11z"/>',
  aparelho: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18.5h2"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  olho: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  sino: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  transferir: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
  pagar: '<path d="M20 6 9 17l-5-5"/>',
  microfone: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 3.5 3.5L16 13l4.5 4.5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  dinheiro: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  carta: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="m3.5 7.5 8.5 6 8.5-6"/>',
  pessoa: '<circle cx="12" cy="8" r="4.5"/><path d="M3.5 21a8.5 7.5 0 0 1 17 0"/>',
  tesoura: '<circle cx="6" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><path d="M8.2 8.500 20 17M8.2 15.500 20 7"/>',
  potes: '<path d="M7 3h10M8 6h8M7.5 6C6 7 5 8.5 5 10.5V18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7.500C19 8.500 18 7 16.500 6"/><path d="M5 14c2.500-1.500 4.500 1.500 7 0s4.500-1.500 7 0"/>',
  mala: '<rect x="5" y="7" width="14" height="13" rx="3"/><path d="M9 7V5.500a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 5.500V7M9.500 10.500v6M14.500 10.500v6"/>',
  maleta: '<rect x="3.500" y="7.500" width="17" height="12" rx="3"/><path d="M9 7.500V6a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 6v1.500M3.500 12.500h17"/>',
  // a estrela fica no centro exato do círculo do balão (12; 11,3)
  conversa: '<path d="M20.5 11.3A8.500 8.500 0 0 1 7.900 18.750L3.500 20.300l1.600-4.040A8.500 8.500 0 1 1 20.500 11.300z"/><path d="M12 7.300l1.100 2.900 2.900 1.100-2.900 1.100L12 15.300l-1.100-2.900L8 11.300l2.900-1.100z"/>',
  ajuda: '<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9.2a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.4-2.6 3.9M12 17h.01"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  seta: '<path d="m9 18 6-6-6-6"/>',
  baixo: '<path d="m6 9 6 6 6-6"/>',
  ferramenta: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  novaConversa: '<path d="M20.500 11.500a8.500 8.500 0 0 1-12.300 7.600L3.500 20.500l1.400-4.700A8.500 8.500 0 1 1 20.500 11.500zM12 8v7M8.500 11.500h7"/>',
  historico: '<path d="M3 12a9 9 0 1 0 2.8-6.500M3 4v4.500h4.500M12 7.500V12l3 2"/>',
  voltar: '<path d="m15 18-6-6 6-6"/>',
  lateral: '<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M9.5 4v16"/>',
  bussola: '<circle cx="12" cy="12" r="9.5"/><path d="m12 6 2.2 6L12 18l-2.2-6z"/>',
  calendario: '<rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  entrada: '<path d="M17 7 7 17M17 17H7V7"/>',
  saida: '<path d="M7 17 17 7M7 7h10v10"/>',
  alvo: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>',
  clipe: '<path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
  repetir: '<path d="m17 2 4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  editar: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  ajuste: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  lixeira: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  // uma folha com a seta que entra: trazer o extrato do banco
  importar: '<path d="M12 3v11M7.500 10 12 14.500 16.500 10"/><path d="M4 14v4.500A2.500 2.500 0 0 0 6.500 21h11a2.500 2.500 0 0 0 2.500-2.500V14"/>',
  // um cofre de arquivo com a seta para dentro: a cópia dos dados
  guardar: '<path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM12 11.500v5m-2.500-2.200 2.500 2.500 2.500-2.500"/>',
  enquete: '<path d="M4 20V11M10 20V4M16 20v-6M21 20H3"/>',
  pessoas: '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.5-4 3.200-6 6.500-6s6 2 6.500 6M15.500 4.800a3.500 3.500 0 0 1 0 6.400M17.500 14.500c2.300.7 3.700 2.600 4 5.500"/>',
  documento: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  recolher: '<rect x="3" y="3.5" width="18" height="17" rx="3"/><path d="M9 3.5v17M15.5 9.5 13 12l2.5 2.5"/>',
  cima: '<path d="m18 15-6-6-6 6"/>',
  ordenar: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  medalha: '<circle cx="12" cy="15" r="6"/><path d="M8.7 10 5.5 3h4.2L12 8l2.300-5h4.2l-3.200 7"/><path d="m10.900 13.950 1.500-1.050v4.200"/>',
  chama: '<path d="M12 2.500c.6 3.700 5.800 5.700 5.800 11.200a5.800 5.800 0 0 1-11.600 0c0-2.400 1.100-3.900 2.300-5 .2 1.700.9 2.600 1.900 3C10.200 8.500 10.500 5 12 2.500z"/>',
  escudo: '<path d="M12 2.800 4.500 5.500v5.700c0 4.700 3.100 8.200 7.500 10 4.400-1.800 7.500-5.300 7.500-10V5.500z"/><path d="m8.800 12 2.300 2.300 4.200-4.400"/>',
  trofeu: '<path d="M7 3.500h10V10a5 5 0 0 1-10 0zM7 5.500H3.800c0 3 1.200 5 3.500 5.300M17 5.500h3.200c0 3-1.200 5-3.500 5.300M12 15v3M8 21h8M9.500 21c0-1.800.9-3 2.500-3s2.500 1.200 2.500 3"/>',
  cadeado: '<rect x="4.500" y="10.500" width="15" height="10.500" rx="3"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2.500"/>',
  rosto: '<path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M8.500 8.500v1.500M15.500 8.500v1.500M12 8.500V13h-1M8.800 15.500a4.600 4.600 0 0 0 6.400 0"/>',
  externo: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};

// Centro óptico: alguns desenhos não ficam no meio exato da grade 24×24
// (ex.: carteira desce meio ponto). O deslocamento abaixo põe o centro da
// "tinta" de cada ícone em (12, 12), assim todo ícone fica no meio do botão.
// Medido com getBBox; confira com `node tests/navegador/alinhamento.cjs`.
const OTICA = {
  conversa: [0, -0.45],
  carteira: [0, 0.5],
  pagar: [0, -0.5],
  ferramenta: [0.54, -0.54],
  calendario: [0, -0.25],
  clipe: [0, 0.3],
  editar: [0, -0.56],
  lua: [0.29, -0.29],
  // Setas: o desenho é simétrico na grade, mas o olho pesa o lado aberto; vão 0,75 para a ponta.
  voltar: [0.75, 0],
  seta: [-0.75, 0],
  cima: [0, 0.75],
  baixo: [0, -0.75],
};

export const icone = (nome, tamanho = 20, classe = '') => {
  const [x, y] = OTICA[nome] || [0, 0];
  return seguro(`<svg class="ic${classe && ` ${classe}`}" width="${tamanho}" height="${tamanho}" viewBox="${x} ${y} 24 24" aria-hidden="true">${P[nome] || DESENHOS[nome] || ''}</svg>`);
};
