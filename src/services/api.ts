import { DbConnectionStatus, Usuario, Empresa, ServidorInfo } from '../types';

/**
 * O token de sessão acompanha toda requisição no header Authorization.
 * A chave da bmAPI fica só no servidor.
 */
let tokenAtual: string | null = null;
let aoExpirar: ((motivo: string) => void) | null = null;

export function setTokenSessao(token: string | null) {
  tokenAtual = token;
}

/** Chamado quando o servidor recusa a sessão (401), para voltar ao login */
export function onSessaoExpirada(fn: (motivo: string) => void) {
  aoExpirar = fn;
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { ...extra };
  if (tokenAtual) h.Authorization = `Bearer ${tokenAtual}`;
  return h;
}

async function parseOrThrow(res: Response): Promise<any> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error || `Falha na requisição (HTTP ${res.status}).`;
    if (res.status === 401 && tokenAtual && aoExpirar) aoExpirar(msg);
    throw new Error(msg);
  }
  return data;
}

async function get<T = any>(url: string): Promise<T> {
  return parseOrThrow(await fetch(url, { headers: headers() }));
}

async function send<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  return parseOrThrow(
    await fetch(url, {
      method,
      headers: headers({ 'Content-Type': 'application/json' }),
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

// ------------------------------------------------------------
// Autenticação
// ------------------------------------------------------------
/** `token` é o X-API-Key do servidor do cliente, digitado no login */
export async function login(
  token: string,
  email: string,
  senha: string,
): Promise<{ token: string; usuario: Usuario; empresa: Empresa; servidor: ServidorInfo }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, email, senha }),
  });
  return parseOrThrow(res);
}

/** Confere o token e devolve a identificação do servidor (POST: token não vai na URL) */
export async function consultarServidor(token: string): Promise<{ numero: number; identificacao: string; connected: boolean; error?: string }> {
  const res = await fetch('/api/servidores/verificar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  return parseOrThrow(res);
}

export async function validarSessao(): Promise<{ usuario: Usuario; empresa: Empresa; servidor: ServidorInfo }> {
  return get('/api/auth/sessao');
}

export async function salvarMeusDados(dados: { email: string; paginaInicial: string; senha?: string; senhaConfirma?: string }): Promise<void> {
  await send('PUT', '/api/auth/meus-dados', dados);
}

// ------------------------------------------------------------
// Status da bmAPI
// ------------------------------------------------------------
export async function fetchDbStatus(): Promise<DbConnectionStatus> {
  return get('/api/db/status');
}

// ------------------------------------------------------------
// Lista de preços / catálogo
// ------------------------------------------------------------
export interface ProdutoLista {
  id: number;
  descricao: string;
  marca: string;
  classe: string;
  un: string;
  /** PRECOVENDA1 */
  preco: number;
  /** ESTOQUE - RESV_DAV - RESV_EF na empresa */
  disponivel: number;
  /** Quantidade de fotos em PROFOTOS */
  fotos: number;
  /** ID da primeira foto (miniatura) */
  fotoPrincipal: number | null;
}

/** Produtos ativos por código/descrição, marca e classe (sem filtro: os primeiros 500 por descrição) */
export async function fetchProdutosLista(f: { q?: string; marca?: string; classe?: string }): Promise<ProdutoLista[]> {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v?.trim()) p.set(k, v.trim());
  return get(`/api/lista/produtos?${p}`);
}

/** Marcas e classes para os filtros */
export async function fetchFiltrosLista(): Promise<{ marcas: string[]; classes: string[] }> {
  return get('/api/lista/filtros');
}

export const fetchFotosProduto = (idProduto: number) => get<{ id: number; descricao: string }[]>(`/api/lista/fotos/${idProduto}`);

/** Baixa a imagem com o token de sessão e devolve uma URL local (blob:) para o <img> */
export async function baixarFotoProduto(idFoto: number): Promise<string> {
  const res = await fetch(`/api/lista/foto/${idFoto}`, { headers: headers() });
  if (!res.ok) await parseOrThrow(res);
  return URL.createObjectURL(await res.blob());
}

/** Miniatura baixada uma vez por foto e mantida em memória enquanto a página estiver aberta */
const cacheMiniaturas = new Map<number, Promise<string>>();

export function miniaturaFoto(idFoto: number): Promise<string> {
  let p = cacheMiniaturas.get(idFoto);
  if (!p) {
    p = baixarFotoProduto(idFoto);
    p.catch(() => cacheMiniaturas.delete(idFoto));
    cacheMiniaturas.set(idFoto, p);
  }
  return p;
}

