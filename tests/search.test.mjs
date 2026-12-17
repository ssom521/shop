import assert from "node:assert/strict";
import test from "node:test";
import { filterProducts } from "../search.js";

const products = [
  { id: "P01", name: "머그컵", price: 12000 },
  { id: "P02", name: "에코백", price: 18000 },
  { id: "P03", name: "노트", price: 5000 },
];

test("공백만 입력하면 전체 상품", () => {
  assert.equal(filterProducts(products, "   ").length, 3);
});

test("앞뒤 공백이 있어도 일치하는 상품을 찾음", () => {
  assert.deepEqual(filterProducts(products, " 머그 "), [products[0]]);
});

test("상품명과 검색어의 띄어쓰기가 달라도 찾음", () => {
  const holder = { name: "월넛 연필꽂이" };
  assert.deepEqual(filterProducts([holder], "월넛연필 꽂이"), [holder]);
});

test("일치하는 상품이 없으면 빈 배열", () => {
  assert.deepEqual(filterProducts(products, "우산"), []);
});

test("검색 후에도 원본은 그대로라 검색어를 지우면 전체 복원", () => {
  const originalProducts = products.map((product) => ({ ...product }));

  assert.deepEqual(filterProducts(products, "머그"), [products[0]]);
  assert.equal(filterProducts(products, "").length, 3);
  assert.deepEqual(products, originalProducts);
});
