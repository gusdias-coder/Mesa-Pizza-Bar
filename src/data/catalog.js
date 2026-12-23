export const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const maps = 'https://www.google.com/maps/search/?api=1&query=Rua+Dinarte+Ribeiro%2C+17%2C+Moinhos+de+Vento%2C+Porto+Alegre%2C+RS';
export const instagram = 'https://www.instagram.com/pizzamesa/';
export const channels = {
  review: null,
  reservations: 'https://reservation-widget.tagme.com.br/reservation/schedule/652ffb304790f4005b319525/reservationWidget',
  delivery: 'https://mesa-pizza.goomer.app/menu',
  pickup: 'https://wa.me/5551995916292',
};
export const revision = '22/12/2026';
export const categories = ['Clássicas', 'Da casa', 'Especial do mês', 'Dolci', 'Bebidas'];

export const products = [
  {
    slug: 'margherita', name: 'Margherita', category: 'Clássicas',
    description: 'Molho de tomate, mozzarella, manjericão, parmesão e azeite de oliva.',
    cents: 6800, photo: '12330736'
  },
  {
    slug: 'diavola', name: 'Diavola', category: 'Clássicas',
    description: 'Molho de tomate, mozzarella, calabresa picante e cebola roxa.',
    cents: 7200, photo: '12332761'
  },
  {
    slug: 'pepperoni', name: 'Pepperoni', category: 'Clássicas',
    description: 'Molho de tomate, mozzarella e pepperoni artesanal.',
    cents: 7200, photo: '12332765'
  },
  {
    slug: '4-formaggi', name: '4 Formaggi', category: 'Clássicas',
    description: 'Pizza branca de mozzarella, gorgonzola, provolone defumado e parmesão.',
    cents: 7900, photo: '12332767'
  },
  {
    slug: 'carbonara', name: 'Carbonara', category: 'Da casa',
    description: 'Bechamel, mozzarella de búfala, bacon, gema de ovo, parmesão e pecorino.',
    cents: 9600, photo: 'carbonara'
  },
  {
    slug: 'terra-tartufo', name: 'Terra & Tartufo', category: 'Da casa',
    description: 'Bechamel trufado, mozzarella, shiitake, parmesão fresco e azeite trufado.',
    cents: 8500, photo: '12332773'
  },
  {
    slug: 'mortadella', name: 'Mortadella con Pistacchio e Burrata', category: 'Da casa',
    description: 'Mozzarella, mortadela Bologna com pistache, burrata rasgada e farofa de pistache.',
    cents: 9400, photo: '12332780'
  },
  {
    slug: 'corn-bacon', name: 'Corn & Bacon', category: 'Da casa',
    description: 'Molho de tomate, mozzarella, milho, lâminas de bacon e orégano.',
    cents: 6800, photo: '12332783'
  },
  {
    slug: 'ragu-bianco', name: 'Ragù Bianco', category: 'Da casa',
    description: 'Ragù alla genovese, mozzarella de búfala, demi-glace, cebolete e parmesão.',
    cents: 9200, photo: '12718498'
  },
  {
    slug: 'calzone-napoletano', name: 'Calzone Napoletano', category: 'Especial do mês',
    description: 'Creme de ricota, mozzarella de búfala, parmesão, salame italiano, molho de tomate e manjericão.',
    cents: 9600, photo: '12932764'
  },
  {
    slug: 'nutella-pistacchio', name: 'Nutella & Pistacchio', category: 'Dolci',
    description: 'Pizza doce com Nutella e farofa de pistache.',
    cents: 5200, photo: '12332790'
  },
  {
    slug: 'cioccolato-bianco', name: 'Cioccolato Bianco & Caramello Salato', category: 'Dolci',
    description: 'Pizza de chocolate branco com caramelo salgado.',
    cents: 4900, photo: '12332796'
  },
  {
    slug: 'coca-zero', name: 'Coca-Cola Zero 250 ml', category: 'Bebidas',
    cents: 1100, photo: '12332839'
  },
  {
    slug: 'coca', name: 'Coca-Cola Original 250 ml', category: 'Bebidas',
    cents: 1100, photo: '12332841'
  },
  { slug: 'guarana', name: 'Guaraná Antártica', category: 'Bebidas', cents: 1100 },
  { slug: 'guarana-zero', name: 'Guaraná Antártica Zero', category: 'Bebidas', cents: 1100 },
  { slug: 'agua', name: 'Água sem gás', category: 'Bebidas', cents: 900, photo: '12332843' },
  { slug: 'agua-com-gas', name: 'Água com gás', category: 'Bebidas', cents: 900, photo: '12332845' },
  { slug: 'stella', name: 'Stella Artois', category: 'Bebidas', cents: 1800 },
  { slug: 'stella-sem-gluten', name: 'Stella Artois Sem Glúten', category: 'Bebidas', cents: 2200 },
  { slug: 'corona', name: 'Corona', category: 'Bebidas', cents: 1800 },
  { slug: 'corona-cero', name: 'Corona Cero', category: 'Bebidas', cents: 1800 }
];

for (const product of products) {
  if (!product.photo) {
    product.photo = 'salao-600';
    product.photoNote = 'Salão da Mesa';
    product.photoAlt = 'Quadros e luminária no salão da Mesa';
  }
  if (['Clássicas','Da casa','Dolci'].includes(product.category)) {
    product.sizes ??= [{ id:'original', label:'Tamanho a confirmar', cents:product.cents }];
    product.cents = product.sizes.find(size => size.cents != null)?.cents ?? null;
  }
}

// Só use original para a opção correspondente ao item vendido anteriormente.
export const variants = new Map();
for (const item of products) {
  for (const size of item.sizes || [{id:'original', cents:item.cents}]) {
    const slug = size.id === 'original' ? item.slug : item.slug+'~'+size.id;
    if (!/^[a-z0-9-]+$/.test(size.id) || variants.has(slug) ||
        (size.cents !== null && (!Number.isSafeInteger(size.cents) || size.cents < 0))) {
      throw Error('Variante inválida em '+item.slug);
    }
    size.key = slug;
    variants.set(slug,{...item,slug,cents:size.cents,name:size.label ? item.name+' · '+size.label : item.name});
  }
}
export const bySlug = new Map(products.map(product => [product.slug, product]));
export const price = cents => cents == null ? 'Preço a confirmar' : (cents / 100).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
export const photoURL = name => base + 'fotos/' + name + '.webp';
export const productURL = slug => base + 'cardapio/' + slug + '/';
