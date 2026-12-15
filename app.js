import { filterProducts } from "./search.js";

const productList = document.querySelector("#products");
const productTotal = document.querySelector("#product-total");
const message = document.querySelector("#message");
const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
const numberFormat = new Intl.NumberFormat("ko-KR");
let originalProducts = null;
let currentQuery = "";

const productPhotos = {
  P01: "images/mug_photo.png",
  P02: "images/pouch_photo.png",
  P03: "images/note_photo.png",
};

function isDisplayableProduct(value) {
  return value !== null
    && typeof value === "object"
    && typeof value.id === "string"
    && typeof value.name === "string"
    && Number.isInteger(value.price)
    && value.price >= 0;
}

function createProductCard(product) {
  const item = document.createElement("li");
  item.className = "product-card";

  const artwork = document.createElement("div");
  artwork.className = "product-art";
  const image = document.createElement("img");
  image.src = productPhotos[product.id] ?? "";
  image.alt = `${product.name} 상품 사진`;
  image.loading = "lazy";
  image.decoding = "async";
  artwork.append(image);

  const info = document.createElement("div");
  info.className = "product-info";

  const details = document.createElement("div");
  const name = document.createElement("h3");
  name.textContent = product.name;
  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = `${numberFormat.format(product.price)}원`;
  details.append(name, price);

  const addButton = document.createElement("button");
  addButton.className = "add-button";
  addButton.type = "button";
  addButton.textContent = `${product.name} 담기`;

  info.append(details, addButton);
  item.append(artwork, info);
  return item;
}

function renderProducts(query = "") {
  if (originalProducts === null) {
    return;
  }

  const matchingProducts = filterProducts(originalProducts, query);
  productList.replaceChildren(...matchingProducts.map(createProductCard));
  productTotal.textContent = `상품 ${matchingProducts.length}개`;
  if (matchingProducts.length > 0) {
    message.textContent = "";
  } else if (originalProducts.length > 0) {
    message.textContent = "검색 결과가 없습니다. 검색 초기화를 눌러 전체 상품을 보세요.";
  } else {
    message.textContent = "등록된 상품이 없습니다.";
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  currentQuery = searchInput.value;
  renderProducts(currentQuery);
});

searchInput.addEventListener("input", () => {
  currentQuery = searchInput.value;
  renderProducts(currentQuery);
});

resetButton.addEventListener("click", () => {
  searchInput.value = "";
  currentQuery = "";
  renderProducts(currentQuery);
  searchInput.focus();
});

async function loadProducts() {
  productList.setAttribute("aria-busy", "true");
  productList.replaceChildren();
  productTotal.textContent = "";
  message.textContent = "상품을 불러오는 중입니다.";

  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      message.textContent = `상품 데이터를 불러오지 못했습니다. (HTTP ${response.status})`;
      return;
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      message.textContent = "상품 데이터 형식이 올바르지 않습니다.";
      return;
    }

    originalProducts = data.filter(isDisplayableProduct);
    renderProducts(currentQuery);
  } catch (error) {
    console.error("상품 데이터를 불러오지 못했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다.";
  } finally {
    productList.setAttribute("aria-busy", "false");
  }
}

loadProducts();
