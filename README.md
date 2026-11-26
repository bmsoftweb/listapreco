# Lista de Preços — catálogo de produtos no celular

Criado a partir do **CalcPV-CTM** (login, casca, campos e listas no padrão da casa), só com a tela
**Lista Preços**, pensada para o celular e instalável como app (PWA):

- Busca por código ou palavras da descrição (em qualquer ordem), com pesquisa automática ao digitar.
- Filtros de marca (`PRODUTOSPRINCIPAL.MARCA`) e classe (`CLASSE`, nome em `PRODUTOSCLASSE`).
- Duas visões: **catálogo** (cards com foto, estilo e-commerce, como a vitrine do estoqueWeb) e
  **lista de preços** (linhas compactas com miniatura).
- Detalhe do produto em tela cheia, com as fotos (`PROFOTOS`) passando com o dedo.
- Preço = `PRECOVENDA1`. Estoque disponível na empresa (`ID_EMPRESA`) =
  `ESTOQUE - RESV_DAV - RESV_EF` de `PRODUTOSREFEMPRESA`, somando as referências do produto;
  zerado ou negativo aparece em vermelho com o selo "SEM ESTOQUE".
- Busca limitada a 500 produtos (aviso para refinar).

Os dados vêm do ERP em DBISAM, pela **bmAPI**, somente leitura.

Stack: Express + Vite (middleware) + React 19 + React Router + Tailwind 4 + mysql2, fonte Jost,
tema claro/escuro. O destaque usa a paleta `marca` com o azul da BMsoft (`#00AFEF`), definida no
`@theme` do `src/index.css`; ícones do app em `public/icone.png` e `public/icone-mascara.png`.

## Rodando

```bash
npm install
cp .env.example .env      # preencha MYSQL_USER / MYSQL_PASSWORD / SESSION_SECRET
PORT=3012 npm run dev     # sem PORT, sobe na 3000
```

O MySQL guarda apenas o cadastro de servidores da bmAPI (`bmapi.servidores`): o token
(X-API-Key) digitado no login encontra a linha do cliente, com a URL e a porta. Os dados do
ERP ficam no DBISAM do ERP, acessados só pelo servidor Node.

## PWA

O service worker (`public/sw.js`) só é registrado no build de produção (`npm run build` +
`npm start`) e a instalação exige HTTPS (ou `localhost`). No Chrome/Android aparece o botão
**Instalar** no rodapé do menu; no iPhone, Safari → Compartilhar → "Adicionar à Tela de Início".
Ao trocar ícones ou arquivos estáticos, aumente a versão do `CACHE` no `sw.js`.

## Executável para os clientes

```bash
npm run build:exe
```

Gera `build/ListaPrecos.exe` (Windows x64), com o Node embutido. Para entregar, copie para uma pasta:

```
ListaPrecos.exe
dist\            (gerada pelo build, vai junto)
.env             (senha do MySQL, SESSION_SECRET, PORT)
```

## Tabelas (somente leitura)

`PRODUTOSPRINCIPAL`, `PRODUTOSCLASSE`, `PRODUTOSREFERENCIA`, `PRODUTOSREFEMPRESA` e `PROFOTOS`.

## Histórico

### 1.0.1
- Login: título "Lista de Preços" no lugar de "Preço de Venda", frase do painel trocada e sem os textos
  de ajuda dentro dos campos (token, usuário e senha).

### 1.0.0
- Primeira versão, a partir do CalcPV-CTM 1.0.5, só com a tela **Lista Preços**: busca, filtros de
  marca e classe, catálogo com fotos e lista de preços, detalhe com fotos, estoque disponível.
- PWA com botão "Instalar" no menu; ícone e cor de destaque da BMsoft.
