import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { addItem, summarize } from "../cart.js";
import { filterProducts } from "../search.js";

const catalog = new URL("../products.json", import.meta.url);
const products = JSON.parse(readFileSync(catalog, "utf8"));

test("모든 상품은 고유한 ID, 이름, 설명, 분류, 원 단위 가격과 사진을 갖는다", () => {
  const ids = new Set();
  const categories = ["키친", "리빙", "문구", "데일리"];
  for (const { id, name, description, category, price, image } of products) {
    assert.match(id, /^\S+$/);
    assert.ok(!ids.has(id), `중복된 상품 ID ${id}`);
    ids.add(id);
    assert.match(name, /\S/, id);
    assert.match(description, /\S/, id);
    assert.ok(categories.includes(category), `${id} 분류 오류`);
    assert.ok(Number.isInteger(price) && price >= 0, `${id} 가격 오류`);
    assert.match(image, /^images\/[^/]+$/, id);
    const photo = statSync(new URL(image, catalog));
    assert.ok(photo.isFile() && photo.size > 0, image);
  }
});

test("기존 상품의 ID, 이름과 가격을 유지한다", () => {
  const originals = [
    { id: "P01", name: "머그컵", price: 12000 },
    { id: "P02", name: "에코백", price: 18000 },
    { id: "P03", name: "노트", price: 5000 },
  ];
  for (const expected of originals) {
    const product = products.find((item) => item.id === expected.id);
    assert.ok(product, expected.id);
    assert.equal(product.name, expected.name);
    assert.equal(product.price, expected.price);
  }
});

test("검색한 무드등과 머그컵 3개를 함께 담으면 무료 배송으로 합산한다", () => {
  const [lamp] = filterProducts(products, " 무드등 ");
  assert.ok(lamp, "무드등 검색 결과 없음");
  assert.match(lamp.name, /무드등/);
  const cart = addItem(addItem([], "P01", 3), lamp.id);
  const totals = summarize(cart, products);
  assert.equal(totals.subtotal, 36000 + lamp.price);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.payable, totals.subtotal);
});
