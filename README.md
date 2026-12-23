# Mesa Pizza & Bar

[Demonstração da Site.on no GitHub Pages](https://gusdias-coder.github.io/Mesa-Pizza-Bar/) para a Mesa Pizza & Bar, em Porto Alegre. A demonstração é **não oficial** e mantém a diretiva `noindex,nofollow`.

O site tem página inicial, galeria de fotos e vídeo, cardápio com busca e categorias, 22 páginas individuais de produto, sacola persistente, revisão de retirada ou entrega e página de erro.

## Desenvolvimento

Use Node.js 24 LTS e npm. O projeto usa Astro em modo estático, CSS e JavaScript nativos.

```sh
npm ci
npm run dev
```

Para gerar e conferir a versão local na raiz do servidor, execute os comandos abaixo e abra a URL informada pelo Astro.

```sh
npm run build
npm run preview
```

Para conferir as páginas com o prefixo do GitHub Pages, use em Linux ou macOS o comando abaixo. No Windows, use o Git Bash ou o WSL.

```sh
npm run build:pages
```

Esse comando configura `BASE_PATH=/Mesa-Pizza-Bar/` e `SITE_URL=https://gusdias-coder.github.io` e gera `docs/` com `.nojekyll`. A origem configurada para o GitHub Pages é a raiz da branch `gh-pages`. Após alterar os fontes, gere o site novamente e inclua os fontes e `docs/` no mesmo commit da `main`. Para publicar, copie apenas o conteúdo de `docs/`, incluindo `.nojekyll`, para a raiz da branch `gh-pages` e envie a atualização dessa branch. Alterar a `main` por si só não atualiza o site. Confira a execução de **pages build and deployment** e a versão servida. Não edite arquivos gerados manualmente. Para outro domínio ou caminho, ajuste o script e preserve a barra final do caminho.

## Conteúdo e manutenção

- `src/data/catalog.js` guarda os produtos e canais. As categorias e preços são uma referência do [Goomer](https://mesa-pizza.goomer.app/menu) consultada em 22/12/2026. Revise o especial do mês, os preços, a data e os itens antes de cada atualização. Valores são inteiros em centavos. Use `null` se o preço estiver pendente. O produto sem preço fica fora do subtotal.
- O campo `slug` é o identificador persistente e a rota. Mantenha-o estável. As fotos de produto ficam em `public/fotos/<photo>.webp`. Para uma bebida sem foto, omita `photo`. O build valida categorias, preços, slugs e a presença dos arquivos informados.
- `src/pages/index.astro` traz as fotos de abertura, os destaques editoriais, a história, o preparo, a galeria, a entrega e a visita. As fotos da casa têm uma versão WebP normal e uma com sufixo `-600`. A abertura usa um recorte AVIF no celular com WebP de reserva. Os textos e as imagens devem descrever o mesmo prato.
- `src/components/Layout.astro` reúne metadados, cabeçalho e rodapé. Os estilos estão em `src/styles` e as interações em `src/scripts`.
- `public/videos/mesa.mp4` é a versão H.264 sem trilha do vídeo da galeria. Só carrega quando a pessoa pede para assistir. Em caso de erro, o site oferece uma foto.
- Horários do salão e reservas ficam sujeitos à confirmação com a casa. A localização abre o Google Maps e as redes levam ao [Instagram](https://www.instagram.com/pizzamesa/). A referência dos canais é o [Linktree da Mesa](https://linktr.ee/mesapizza).

## Limites da demonstração

O checkout utiliza somente dados fictícios e produz uma prévia de um pedido de teste, que pode ser copiada. Não abre o WhatsApp, envia mensagens, registra pedidos ou coleta dados pessoais. Os canais oficiais ficam separados e identificados; não recebem a sacola da demonstração. Não há credenciais, analytics, banco de dados ou painel administrativo.

A modalidade usa a chave separada mesa:demo:sacola:v1:service. O site usa nome, endereço e observações fictícios e não persiste esses dados. A chave local `mesa:demo:sacola:v1` registra apenas identificadores dos itens, quantidades e últimos preços para reconciliação. O cálculo sempre usa o catálogo do build. Sem acesso ao armazenamento, a sacola funciona na página atual.

## Verificação

A matriz inicial de testes cobriu Chromium e WebKit em 320, 375, 390, 768, 844 em paisagem, 1024, 1440 e 1920 px. Para novas versões, confira os links diretos, a navegação com teclado, a busca sem acentos, os filtros, as fotos, a reprodução por ação da pessoa, os controles em paisagem, a opção de movimento reduzido e a operação sem JavaScript. Verifique uma sacola mista após editar, remover, recarregar e alternar entre os canais. Na referência desta edição, duas Margheritas, uma Mortadella con Pistacchio e Burrata e uma água sem gás totalizam R$ 239,00.

## Créditos e direitos

O código acompanha a licença MIT do repositório. A marca, as fotografias, a arte da casa e o vídeo pertencem aos respectivos titulares e não integram a licença de software. A autorização de exibição neste projeto não concede direitos de reutilização a terceiros.

- Fotografias da [Mesa no Instagram](https://www.instagram.com/pizzamesa/), incluindo [Carbonara](https://www.instagram.com/p/Dgx1L1CKU1s/), [cozinha](https://www.instagram.com/p/DhNze2vFyFk/), [salada](https://www.instagram.com/p/Dg-pBV0kWtc/) e [delivery](https://www.instagram.com/p/Dg3AX0wmKvG/). O selo usa o personagem fotografado nos azulejos da cozinha.
- Fotos de produtos do catálogo da [Mesa no Goomer](https://mesa-pizza.goomer.app/). O vídeo foi fornecido para este projeto.
- Instrument Serif e DM Sans são servidas localmente. As licenças SIL Open Font License estão em `public/fontes/`.
