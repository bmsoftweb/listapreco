import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ImageOff, LayoutGrid, List, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { fetchFiltrosLista, fetchFotosProduto, fetchProdutosLista, baixarFotoProduto, miniaturaFoto, ProdutoLista } from '../services/api';
import { formatCurrencyBRL, formatQtd } from '../utils/formatters';
import { INPUT_CLASS } from '@/components/FormCrm';
import { AvisoErro } from '@/components/AvisoErro';
import { CampoLista } from './CampoLista';
import { useRefreshDaTela } from './LayoutApp';

const CHAVE_VISAO = 'listaprecos_visao';

/** Lista de preços e catálogo de produtos com fotos (vitrine do estoqueWeb), pensada para o celular */
export const ListaPrecosView: React.FC = () => {
  const [q, setQ] = useState('');
  const [marca, setMarca] = useState('');
  const [classe, setClasse] = useState('');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [opcoes, setOpcoes] = useState<{ marcas: string[]; classes: string[] } | null>(null);
  const [produtos, setProdutos] = useState<ProdutoLista[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [aberto, setAberto] = useState<ProdutoLista | null>(null);
  const [visao, setVisao] = useState<'cards' | 'lista'>(() => {
    try {
      return localStorage.getItem(CHAVE_VISAO) === 'lista' ? 'lista' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const pedido = useRef(0);

  const trocarVisao = (v: 'cards' | 'lista') => {
    setVisao(v);
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {
      // sem storage: vale até recarregar
    }
  };

  useEffect(() => {
    fetchFiltrosLista().then(setOpcoes).catch((e) => setErro(e.message));
  }, []);

  const pesquisar = async () => {
    const meu = ++pedido.current;
    setCarregando(true);
    try {
      const lista = await fetchProdutosLista({ q, marca, classe });
      if (meu === pedido.current) setProdutos(lista);
    } catch (e: any) {
      if (meu === pedido.current) setErro(e.message);
    } finally {
      if (meu === pedido.current) setCarregando(false);
    }
  };

  // Pesquisa sozinha ao digitar (pausa de 400 ms) e ao trocar marca/classe
  useEffect(() => {
    const t = setTimeout(pesquisar, 400);
    return () => clearTimeout(t);
  }, [q, marca, classe]);

  useRefreshDaTela(pesquisar);

  const qtdFiltros = (marca ? 1 : 0) + (classe ? 1 : 0);
  const botaoIcone = (ativo: boolean) =>
    `h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-[0.375rem] border transition-colors cursor-pointer ${
      ativo
        ? 'border-marca-500 bg-marca-50 text-marca-700 dark:bg-marca-950/40 dark:text-marca-300'
        : 'border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
    }`;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Busca e filtros */}
      <div className="shrink-0 p-3 space-y-2 bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800">
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), pesquisar())}
              placeholder="Código ou descrição"
              title="Código do produto ou palavras da descrição, em qualquer ordem"
              className={`${INPUT_CLASS} !h-10 !pl-9`}
            />
          </div>
          <button type="button" onClick={() => setFiltrosAbertos((a) => !a)} title="Filtrar por marca e classe" className={`${botaoIcone(filtrosAbertos || qtdFiltros > 0)} relative`}>
            <SlidersHorizontal className="w-4 h-4" />
            {qtdFiltros > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-marca-600 text-white text-[10px] font-bold leading-4">{qtdFiltros}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => trocarVisao(visao === 'cards' ? 'lista' : 'cards')}
            title={visao === 'cards' ? 'Ver como lista de preços' : 'Ver como catálogo (fotos)'}
            className={botaoIcone(false)}
          >
            {visao === 'cards' ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
          </button>
        </div>

        {filtrosAbertos && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <CampoLista value={marca} onChange={setMarca} opcoes={opcoes?.marcas ?? []} placeholder="Todas as marcas" title="Marca: digite o início ou escolha na lista" className={`${INPUT_CLASS} !h-10`} />
            <CampoLista value={classe} onChange={setClasse} opcoes={opcoes?.classes ?? []} placeholder="Todas as classes" title="Classe: digite parte do código ou da descrição, ou escolha na lista" className={`${INPUT_CLASS} !h-10`} />
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
          <span>
            {produtos ? `${produtos.length}${produtos.length >= 500 ? '+' : ''} produto(s)` : ' '}
            {produtos && produtos.length >= 500 && ' • refine a busca para ver os demais'}
          </span>
          {(q || qtdFiltros > 0) && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setMarca('');
                setClasse('');
              }}
              className="text-marca-600 dark:text-marca-400 font-semibold cursor-pointer"
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Resultado */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-stone-50 dark:bg-stone-950 relative">
        {carregando && (
          <div className="sticky top-0 z-10 h-0.5 bg-marca-500/70 animate-pulse" />
        )}
        {!produtos && carregando && (
          <div className="py-24 flex items-center justify-center gap-2 text-xs text-stone-500">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando produtos…
          </div>
        )}
        {produtos && produtos.length === 0 && !carregando && (
          <div className="py-24 text-center text-xs text-stone-400">Nenhum produto encontrado.</div>
        )}

        {produtos && produtos.length > 0 && visao === 'cards' && (
          <div className="p-3 grid gap-2 sm:gap-3 grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
            {produtos.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => setAberto(p)}
                className="group flex flex-col text-left bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden active:scale-[0.98] transition-transform cursor-pointer"
              >
                <div className="relative w-full aspect-square bg-white dark:bg-stone-950 flex items-center justify-center overflow-hidden">
                  {p.fotoPrincipal ? <Miniatura idFoto={p.fotoPrincipal} alt={p.descricao} /> : <SemImagem />}
                  {p.disponivel <= 0 && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">SEM ESTOQUE</span>
                  )}
                  {p.fotos > 1 && (
                    <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/90 dark:bg-stone-800/90 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                      <Camera className="w-3 h-3" /> {p.fotos}
                    </span>
                  )}
                </div>
                <div className="flex-1 flex flex-col gap-0.5 p-2.5 border-t border-stone-100 dark:border-stone-800">
                  <div className="text-[10px] text-stone-400 uppercase tracking-wide truncate">{p.marca || p.classe || ' '}</div>
                  <div className="text-xs font-medium text-stone-800 dark:text-stone-100 leading-snug line-clamp-2 min-h-[2.5em]">{p.descricao}</div>
                  <div className="mt-auto pt-1 text-base font-bold text-marca-700 dark:text-marca-300 leading-tight">
                    {formatCurrencyBRL(p.preco)} <span className="text-[10px] font-normal text-stone-400">/{p.un || 'un'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <Disponivel produto={p} />
                    <span className="font-mono text-[10px] text-stone-400">#{p.id}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {produtos && produtos.length > 0 && visao === 'lista' && (
          <ul className="divide-y divide-stone-200 dark:divide-stone-800 bg-white dark:bg-stone-900">
            {produtos.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setAberto(p)} className="w-full flex items-center gap-3 px-3 py-2 text-left active:bg-stone-100 dark:active:bg-stone-800 cursor-pointer">
                  <div className="relative w-12 h-12 shrink-0 rounded border border-stone-100 dark:border-stone-800 bg-white dark:bg-stone-950 overflow-hidden flex items-center justify-center">
                    {p.fotoPrincipal ? <Miniatura idFoto={p.fotoPrincipal} alt="" pequena /> : <SemImagem />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-stone-800 dark:text-stone-100 leading-snug line-clamp-2">{p.descricao}</div>
                    <div className="text-[10px] text-stone-400 truncate">
                      #{p.id}
                      {p.marca && ` • ${p.marca}`}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-bold text-marca-700 dark:text-marca-300">{formatCurrencyBRL(p.preco)}</div>
                    <div className="text-[10px] text-stone-400">/{p.un || 'un'}</div>
                    <Disponivel produto={p} className="text-[11px]" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {aberto && <DetalheProduto produto={aberto} onFechar={() => setAberto(null)} />}
      {erro && <AvisoErro mensagem={erro} onFechar={() => setErro('')} />}
    </div>
  );
};

/** Produto em tela cheia: fotos deslizando com o dedo (scroll-snap) e os dados */
const DetalheProduto: React.FC<{ produto: ProdutoLista; onFechar: () => void }> = ({ produto, onFechar }) => {
  const [fotos, setFotos] = useState<{ id: number; descricao: string }[] | null>(produto.fotos ? null : []);
  const [urls, setUrls] = useState<Record<number, string | 'erro'>>({});
  const [atual, setAtual] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onFechar();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onFechar]);

  useEffect(() => {
    if (!produto.fotos) return;
    let vivo = true;
    const criadas: string[] = [];
    fetchFotosProduto(produto.id)
      .then(async (lista) => {
        if (!vivo) return;
        setFotos(lista);
        // Uma a uma: a bmAPI lê cada blob da base
        for (const f of lista) {
          try {
            const url = await baixarFotoProduto(f.id);
            criadas.push(url);
            if (!vivo) return;
            setUrls((u) => ({ ...u, [f.id]: url }));
          } catch {
            if (vivo) setUrls((u) => ({ ...u, [f.id]: 'erro' }));
          }
        }
      })
      .catch(() => vivo && setFotos([]));
    return () => {
      vivo = false;
      criadas.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [produto.id, produto.fotos]);

  const total = fotos?.length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-stone-900">
      <div className="h-14 shrink-0 flex items-center gap-2 px-2 border-b border-stone-200 dark:border-stone-800">
        <button type="button" onClick={onFechar} title="Voltar para a lista" className="p-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="flex-1 min-w-0 text-sm font-semibold truncate text-stone-800 dark:text-stone-100">#{produto.id}</span>
        <button type="button" onClick={onFechar} title="Fechar" className="p-2 rounded-lg text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-2xl mx-auto">
          {/* Fotos */}
          <div className="relative bg-white dark:bg-stone-950">
            {fotos === null ? (
              <div className="aspect-square flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-stone-300" />
              </div>
            ) : total === 0 ? (
              <div className="aspect-square flex items-center justify-center">
                <SemImagem />
              </div>
            ) : (
              <div
                className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none]"
                onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
              >
                {fotos.map((f) => (
                  <div key={f.id} className="w-full shrink-0 snap-center aspect-square flex items-center justify-center p-4">
                    {urls[f.id] === 'erro' ? (
                      <ImageOff className="w-8 h-8 text-stone-300" />
                    ) : urls[f.id] ? (
                      <img src={urls[f.id]} alt={f.descricao || produto.descricao} className="w-full h-full object-contain" />
                    ) : (
                      <Loader2 className="w-6 h-6 animate-spin text-stone-300" />
                    )}
                  </div>
                ))}
              </div>
            )}
            {total > 1 && (
              <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
                {fotos!.map((f, i) => (
                  <span key={f.id} className={`h-1.5 rounded-full transition-all ${i === atual ? 'w-4 bg-marca-600' : 'w-1.5 bg-stone-300 dark:bg-stone-600'}`} />
                ))}
              </div>
            )}
          </div>

          {/* Dados */}
          <div className="p-4 space-y-3 border-t border-stone-100 dark:border-stone-800">
            {produto.marca && <div className="text-[11px] text-stone-400 uppercase tracking-wider">{produto.marca}</div>}
            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50 leading-snug">{produto.descricao}</h3>
            <div>
              <div className="text-2xl font-bold text-marca-700 dark:text-marca-300">{formatCurrencyBRL(produto.preco)}</div>
              <div className="text-xs text-stone-400">por {produto.un || 'unidade'}</div>
            </div>
            <div className="flex items-center gap-2">
              <Disponivel produto={produto} className="text-sm" />
              {produto.disponivel <= 0 && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white">SEM ESTOQUE</span>}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
              <dt className="text-stone-400">Código</dt>
              <dd className="font-mono text-stone-700 dark:text-stone-200">{produto.id}</dd>
              {produto.classe && (
                <>
                  <dt className="text-stone-400">Classe</dt>
                  <dd className="text-stone-700 dark:text-stone-200">{produto.classe}</dd>
                </>
              )}
              {produto.marca && (
                <>
                  <dt className="text-stone-400">Marca</dt>
                  <dd className="text-stone-700 dark:text-stone-200">{produto.marca}</dd>
                </>
              )}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Miniatura baixada só quando aparece na tela */
const Miniatura: React.FC<{ idFoto: number; alt: string; pequena?: boolean }> = ({ idFoto, alt, pequena }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visivel, setVisivel] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          setVisivel(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!visivel) return;
    let vivo = true;
    miniaturaFoto(idFoto)
      .then((u) => vivo && setUrl(u))
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
    };
  }, [visivel, idFoto]);

  return (
    <div ref={ref} className={`absolute inset-0 flex items-center justify-center ${pequena ? 'p-0.5' : 'p-2'}`}>
      {url ? (
        <img src={url} alt={alt} className="w-full h-full object-contain" />
      ) : falhou ? (
        <SemImagem />
      ) : (
        <Loader2 className="w-4 h-4 animate-spin text-stone-300" />
      )}
    </div>
  );
};

/** Estoque disponível: verde com saldo, vermelho zerado ou negativo */
const Disponivel: React.FC<{ produto: ProdutoLista; className?: string }> = ({ produto, className = '' }) => (
  <span className={`font-bold whitespace-nowrap ${produto.disponivel <= 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'} ${className}`}>
    {formatQtd(produto.disponivel)} {produto.un} disp.
  </span>
);

/** Imagem padrão para produto sem foto ou foto que não carregou */
const SemImagem = () => (
  <img src="/sem_imagem.jpeg" alt="Sem imagem" className="w-3/5 object-contain mix-blend-multiply opacity-50 dark:invert dark:mix-blend-screen dark:opacity-40" />
);
