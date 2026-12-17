import { isValidQuantity } from "./cart.js";

export function formatPrice(value) {
  return `${value.toLocaleString("ko-KR")}원`;
}

// 같은 공간에서 쓰는 물건을 먼저 보여주고, 부족하면 같은 분류로 채웁니다.
const pairings = [
  ["P17", "P20", "P10", "P19"],
  ["P13", "P21", "P14", "P03", "P15"],
  ["P01", "P07", "P19", "P09"],
  ["P04", "P05", "P08"],
  ["P06", "P11", "P04"],
  ["P02", "P16", "P12"],
];

export function relatedProducts(product, products) {
  const ids = pairings.find(group => group.includes(product.id)) || [];
  const matches = ids.map(id => products.find(item => item.id === id));
  const category = products.filter(item => item.category === product.category);
  return [...new Set([...matches, ...category])]
    .filter(item => item && item.id !== product.id).slice(0, 3);
}

export function recentProducts(ids, products) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids)].map(id => products.find(item => item.id === id)).filter(Boolean).slice(0, 6);
}

// 바로 구매 링크에서는 ID와 수량만 받고 가격은 항상 상품 목록에서 읽습니다.
export function directOrder(params, products) {
  const productId = params.get("product");
  const quantity = Number(params.get("qty"));
  if (!products.some(item => item.id === productId) || !isValidQuantity(quantity)) return [];
  return [{ productId, quantity }];
}
