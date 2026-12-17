import { addItem, removeItem, summarize } from "./cart.js";
import { filterProducts } from "./search.js";
import { loadCart, saveCart } from "./storage.js";

const productList = document.querySelector("#products");
const productTotal = document.querySelector("#product-total");
const message = document.querySelector("#message");
const count = document.querySelector("#count");
const cartLink = document.querySelector(".cart-link");
const cartCount = document.querySelector("#cart-count");
const cartList = document.querySelector("#cart");
const summary = document.querySelector("#summary");
const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search");
const resetButton = document.querySelector("#reset");
const numberFormat = new Intl.NumberFormat("ko-KR");
let originalProducts = null;
let currentQuery = "";
const state = { cart: [] };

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
  addButton.addEventListener("click", () => {
    update(() => addItem(state.cart, product.id, 1));
  });

  info.append(details, addButton);
  item.append(artwork, info);
  return item;
}

function update(change) {
  try {
    state.cart = change();
    saveCart(localStorage, state.cart);
    message.textContent = "";
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }

    message.textContent = `${error.message} (1~99 사이의 정수만 입력할 수 있습니다)`;
  }

  renderCart();
}

function renderCart() {
  cartList.replaceChildren();

  const totals = summarize(state.cart, originalProducts ?? []);
  summary.textContent = `소계 ${numberFormat.format(totals.subtotal)}원 · 배송비 ${numberFormat.format(totals.shipping)}원 · 합계 ${numberFormat.format(totals.payable)}원`;
  cartCount.textContent = String(state.cart.length);
  cartLink.setAttribute("aria-label", `장바구니, ${state.cart.length}개`);

  if (state.cart.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "cart-empty";
    emptyItem.textContent = "장바구니가 비어 있습니다.";
    cartList.append(emptyItem);
    return;
  }

  state.cart.forEach((cartItem, index) => {
    const product = originalProducts.find((item) => item.id === cartItem.productId);
    if (!product) {
      throw new Error(`상품을 찾을 수 없습니다: ${cartItem.productId}`);
    }

    const item = document.createElement("li");
    item.className = "cart-item";

    const details = document.createElement("div");
    details.className = "cart-item-details";
    const name = document.createElement("span");
    name.className = "cart-product-name";
    name.textContent = product.name;
    const price = document.createElement("span");
    price.className = "cart-product-price";
    price.textContent = `${numberFormat.format(product.price)}원`;
    details.append(name, price);

    const quantityField = document.createElement("div");
    quantityField.className = "cart-quantity-field";
    const quantityId = `cart-quantity-${index}`;
    const quantityLabel = document.createElement("label");
    quantityLabel.htmlFor = quantityId;
    quantityLabel.textContent = `${product.name} 수량`;
    const quantityInput = document.createElement("input");
    quantityInput.className = "cart-quantity-input";
    quantityInput.id = quantityId;
    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.max = "99";
    quantityInput.step = "1";
    quantityInput.value = String(cartItem.quantity);
    const commitQuantity = () => {
      update(() => {
        const item = state.cart.find((item) => item.productId === cartItem.productId);
        if (item) {
          item.quantity = parseInt(quantityInput.value, 10);
        }
        return state.cart;
      });
    };
    quantityInput.addEventListener("change", commitQuantity);
    quantityInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitQuantity();
      }
    });
    quantityField.append(quantityLabel, quantityInput);

    const removeButton = document.createElement("button");
    removeButton.className = "cart-remove-button";
    removeButton.type = "button";
    removeButton.textContent = `${product.name} 삭제`;
    removeButton.addEventListener("click", () => {
      update(() => removeItem(state.cart, cartItem.productId));
    });

    item.append(details, quantityField, removeButton);
    cartList.append(item);
  });
}

function renderProducts(query = "") {
  if (originalProducts === null) {
    return;
  }

  const matchingProducts = filterProducts(originalProducts, query);
  productList.replaceChildren(...matchingProducts.map(createProductCard));
  productTotal.textContent = `상품 ${matchingProducts.length}개`;
  count.textContent = `상품 ${matchingProducts.length}개`;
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
    const restoredCart = loadCart(localStorage, originalProducts);
    state.cart = restoredCart.cart;
    if (restoredCart.warning) {
      message.textContent = restoredCart.warning;
    }
    renderCart();
  } catch (error) {
    console.error("상품 데이터를 불러오지 못했습니다.", error);
    message.textContent = "상품 데이터를 불러오지 못했습니다.";
  } finally {
    productList.setAttribute("aria-busy", "false");
  }
}

renderCart();
loadProducts();
