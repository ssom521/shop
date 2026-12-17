export function normalizeQuery(text) {
  return text.replace(/\s+/g, "").toLowerCase();
}

export function filterProducts(products, text) {
  const query = normalizeQuery(text);
  return query
    ? products.filter((product) => normalizeQuery(product.name).includes(query))
    : products.slice();
}
