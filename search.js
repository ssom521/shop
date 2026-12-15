export function normalizeQuery(text) {
  return text.trim().toLowerCase();
}

export function filterProducts(products, text) {
  const query = normalizeQuery(text);
  return query
    ? products.filter((product) => product.name.toLowerCase().includes(query))
    : products.slice();
}
