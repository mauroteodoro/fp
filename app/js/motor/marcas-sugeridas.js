// Quem escolhe a categoria antes de escrever ganha atalhos com as empresas mais comuns dali
// ("Assinaturas · Streaming" → Netflix, Prime Video…). Só empresas e serviços. Sem DOM.
import { MARCAS } from './marcas.js';

const POR_CATEGORIA = [
  [/streaming/, 'netflix prime-video disney hbo-max globoplay youtube-premium apple-tv paramount crunchyroll'],
  [/musica/, 'spotify youtube-music apple-music amazon-music deezer tidal'],
  [/games|jogos/, 'playstation xbox nintendo steam epic-games roblox riot-games'],
  [/apps e nuvem/, 'icloud google-one microsoft-365 chatgpt canva dropbox adobe duolingo'],
  [/assinatura/, 'netflix prime-video disney hbo-max globoplay youtube-premium spotify icloud'],
  [/aplicativo/, 'uber 99 indrive cabify'],
  [/combustivel/, 'ipiranga shell petrobras'],
  [/delivery/, 'ifood 99food rappi ze-delivery'],
  [/lanches/, 'mcdonalds burger-king subway starbucks kfc'],
  [/supermercado/, 'carrefour assai atacadao grupo-mateus oxxo'],
  [/farmacia/, 'drogasil droga-raia pague-menos drogaria-sao-paulo'],
  [/academia/, 'smart-fit bluefit wellhub totalpass'],
  [/pet shop|racao|pets/, 'petz cobasi petlove'],
  [/celular$|internet/, 'vivo claro tim oi'],
  [/roupas/, 'renner riachuelo cea hering shein zara'],
  [/online|compras/, 'amazon mercado-livre shopee tiktok-shop magazine-luiza casas-bahia americanas aliexpress'],
  [/eletrodomest|moveis|eletronicos|celulares/, 'casas-bahia magazine-luiza amazon mercado-livre americanas'],
  [/passagens/, 'latam gol azul decolar'],
  [/hospedagem/, 'airbnb booking'],
  [/aluguel de carro/, 'localiza movida unidas'],
];
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** As empresas a oferecer, só as que têm logo: [{ id, nome }]. A subcategoria manda; sem ela, a categoria. */
export function marcasSugeridas(categoria, subcategoria, comLogo) {
  const nome = semAcento(subcategoria || categoria);
  const ids = nome ? POR_CATEGORIA.find(([re]) => re.test(nome))?.[1].split(' ') || [] : [];
  return ids.filter((id) => comLogo.has(id)).map((id) => MARCAS.find((m) => m.id === id));
}
