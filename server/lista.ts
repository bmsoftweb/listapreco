import { Router, Request, Response } from 'express';
import { consultar, baixarBlob, sqlInteiro, sqlTexto, sqlListaInteiros } from './bmapi.js';
import { config } from './config.js';

/**
 * Lista de preços e catálogo (somente leitura).
 *  - PRODUTOSPRINCIPAL (+ PRODUTOSCLASSE): produtos ativos, preço = PRECOVENDA1
 *  - PROFOTOS: fotos dos produtos (blob pela rota /blob da bmAPI)
 */

/** Quantidade de fotos e id da primeira foto por produto, em lotes */
async function contarFotos(ids: number[]): Promise<Map<number, { qtd: number; primeira: number }>> {
  const mapa = new Map<number, { qtd: number; primeira: number }>();
  for (let i = 0; i < ids.length; i += 500) {
    const rows = await consultar(
      `SELECT ID_PRODUTO id_produto, COUNT(*) qtd, MIN(ID) primeira FROM PROFOTOS
        WHERE ID_PRODUTO IN (${sqlListaInteiros(ids.slice(i, i + 500))}) GROUP BY ID_PRODUTO`,
    );
    for (const r of rows) mapa.set(Number(r.id_produto), { qtd: Number(r.qtd || 0), primeira: Number(r.primeira) });
  }
  return mapa;
}

/** Disponível por produto na empresa (ESTOQUE - RESV_DAV - RESV_EF, somando as referências), em lotes */
async function disponivelPorProduto(ids: number[]): Promise<Map<number, number>> {
  const mapa = new Map<number, number>();
  for (let i = 0; i < ids.length; i += 500) {
    const rows = await consultar(
      `SELECT B.ID_PRODUTO id_produto,
              SUM(COALESCE(C.ESTOQUE,0) - COALESCE(C.RESV_DAV,0) - COALESCE(C.RESV_EF,0)) disp
         FROM PRODUTOSREFEMPRESA C JOIN PRODUTOSREFERENCIA B ON B.ID = C.ID_REF
        WHERE C.ID_EMPRESA = ${sqlInteiro(config.idEmpresa)} AND B.ID_PRODUTO IN (${sqlListaInteiros(ids.slice(i, i + 500))})
        GROUP BY B.ID_PRODUTO`,
    );
    for (const r of rows) mapa.set(Number(r.id_produto), Number(r.disp || 0));
  }
  return mapa;
}

export function createListaRouter() {
  const router = Router();

  /**
   * GET /api/lista/produtos?q=&marca=&classe=
   * q = código (só dígitos) ou palavras da descrição (todas precisam aparecer, em qualquer ordem);
   * marca = início da marca; classe = "COD - DESCRIÇÃO" da lista ou trecho do código/descrição da classe.
   */
  router.get('/lista/produtos', async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q ?? '').trim().toUpperCase();
      const marca = String(req.query.marca ?? '').trim().toUpperCase();
      const classe = String(req.query.classe ?? '').trim().toUpperCase();
      const filtros = ["A.ATIVO = 'S'"];
      if (/^\d{1,9}$/.test(q)) filtros.push(`A.ID = ${sqlInteiro(q)}`);
      else for (const palavra of q.split(/\s+/).filter(Boolean)) filtros.push(`UPPER(A.DESCRICAO) LIKE ${sqlTexto(`%${palavra}%`)}`);
      if (marca) filtros.push(`UPPER(A.MARCA) LIKE ${sqlTexto(`${marca}%`)}`);
      if (classe) {
        const cod = classe.includes(' - ') ? classe.slice(0, classe.indexOf(' - ')).trim() : '';
        filtros.push(
          cod
            ? `UPPER(A.CLASSE) = ${sqlTexto(cod)}`
            : `(UPPER(A.CLASSE) LIKE ${sqlTexto(`${classe}%`)} OR UPPER(X.DESCRICAO) LIKE ${sqlTexto(`%${classe}%`)})`,
        );
      }
      // ponytail: TOP 500; paginação no servidor se uma busca passar disso
      const rows = await consultar(
        `SELECT A.ID id, A.DESCRICAO descricao, A.MARCA marca, A.CLASSE classe, X.DESCRICAO desc_classe,
                A.UNVENDA un, A.PRECOVENDA1 pv
           FROM PRODUTOSPRINCIPAL A
           LEFT JOIN PRODUTOSCLASSE X ON X.CLASSE = A.CLASSE
          WHERE ${filtros.join(' AND ')}
          ORDER BY descricao TOP 500`,
      );
      const ids = rows.map((r) => Number(r.id));
      const [fotos, disp] = await Promise.all([contarFotos(ids), disponivelPorProduto(ids)]);
      res.json(
        rows.map((r) => ({
          id: Number(r.id),
          descricao: String(r.descricao || '').trim(),
          marca: String(r.marca || '').trim(),
          classe: [String(r.classe || '').trim(), String(r.desc_classe || '').trim()].filter(Boolean).join(' - '),
          un: String(r.un || '').trim(),
          preco: Number(r.pv || 0),
          disponivel: disp.get(Number(r.id)) ?? 0,
          fotos: fotos.get(Number(r.id))?.qtd ?? 0,
          fotoPrincipal: fotos.get(Number(r.id))?.primeira ?? null,
        })),
      );
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err.message });
    }
  });

  /** GET /api/lista/filtros : marcas dos produtos ativos e classes ("COD - DESCRIÇÃO") */
  router.get('/lista/filtros', async (_req: Request, res: Response) => {
    try {
      const [marcas, classes] = await Promise.all([
        consultar(`SELECT DISTINCT MARCA marca FROM PRODUTOSPRINCIPAL WHERE ATIVO = 'S' AND MARCA <> '' ORDER BY marca`),
        consultar(`SELECT CLASSE classe, DESCRICAO descricao FROM PRODUTOSCLASSE ORDER BY classe`),
      ]);
      res.json({
        marcas: [...new Set(marcas.map((r) => String(r.marca || '').trim()).filter(Boolean))],
        classes: classes
          .map((r) => [String(r.classe || '').trim(), String(r.descricao || '').trim()].filter(Boolean).join(' - '))
          .filter(Boolean),
      });
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err.message });
    }
  });

  /** GET /api/lista/fotos/:idProduto : fotos cadastradas do produto, sem o conteúdo */
  router.get('/lista/fotos/:idProduto', async (req: Request, res: Response) => {
    try {
      const rows = await consultar('SELECT ID id, DESCRICAO descricao FROM PROFOTOS WHERE ID_PRODUTO = :p ORDER BY ID', {
        p: Math.trunc(Number(req.params.idProduto)),
      });
      res.json(rows.map((r) => ({ id: Number(r.id), descricao: String(r.descricao ?? '').trim() })));
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err.message });
    }
  });

  /** GET /api/lista/foto/:idFoto : imagem (PROFOTOS.FOTO) */
  router.get('/lista/foto/:idFoto', async (req: Request, res: Response) => {
    try {
      const foto = await baixarBlob('SELECT FOTO FROM PROFOTOS WHERE ID = :id', { id: Math.trunc(Number(req.params.idFoto)) });
      if (!foto) return res.status(404).json({ error: 'Foto não encontrada.' });
      res.setHeader('Content-Type', foto.contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.send(foto.conteudo);
    } catch (err: any) {
      res.status(err?.status || 500).json({ error: err.message });
    }
  });

  return router;
}
