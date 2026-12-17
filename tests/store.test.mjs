import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { summarize } from "../cart.js";
import { directOrder, recentProducts, relatedProducts } from "../shop-tools.js";
import { filterProducts } from "../search.js";

const products = JSON.parse(readFileSync(new URL("../products.json", import.meta.url), "utf8"));

test("신상품 4종이 검색되고 기존 상품의 개수와 구분된다", () => {
  const arrivals = products.filter(item => item.isNew);
  assert.deepEqual(arrivals.map(item => item.id).sort(), ["P17", "P19", "P20", "P21"]);
  assert.ok(products.length >= 20);
  for (const name of ["도마", "원목의자", "카라페", "키친 크로스"]) {
    assert.equal(filterProducts(arrivals, name).length, 1);
  }
});

test("바로 구매는 상품과 수량만 읽고 상품 목록의 가격과 배송비를 적용한다", () => {
  const order = directOrder(new URLSearchParams("product=P21&qty=2&price=0"), products);
  assert.deepEqual(order, [{ productId: "P21", quantity: 2 }]);
  assert.equal(summarize(order, products).payable, 178000);
  const one = directOrder(new URLSearchParams("product=P19&qty=1"), products);
  assert.equal(summarize(one, products).payable, 21000);
});

test("잘못된 바로 구매 링크로는 주문서를 만들지 않는다", () => {
  for (const query of ["product=bad&qty=1", "qty=2", "product=P01", "product=P18&qty=1",
    "product=P21&qty=0", "product=P21&qty=1.5", "product=P21&qty=100", "product=P21&qty=abc"]) {
    assert.deepEqual(directOrder(new URLSearchParams(query), products), []);
  }
});

test("최근 본 상품은 중복과 삭제된 항목을 제외하고 앞에서 여섯 개까지 보여 준다", () => {
  const ids = ["P21", "P01", "P21", "P18", "P03", "P04", "P05", "P06", "P07"];
  assert.deepEqual(recentProducts(ids, products).map(item => item.id),
    ["P21", "P01", "P03", "P04", "P05", "P06"]);
  assert.deepEqual(recentProducts(null, products), []);
});

test("함께 쓰는 상품은 자기 자신과 중복을 제외하고 최대 세 개까지 표시한다", () => {
  for (const product of products) {
    const matches = relatedProducts(product, products);
    const ids = new Set(matches.map(item => item.id));
    assert.ok(matches.length > 0 && matches.length <= 3);
    assert.equal(ids.size, matches.length);
    assert.ok(!ids.has(product.id));
  }
});
