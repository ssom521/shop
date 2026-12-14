const productList = document.querySelector("#product-list");
const productTotal = document.querySelector("#product-total");
const cartLink = document.querySelector(".cart-link");
const cartCount = document.querySelector("#cart-count");
const feedback = document.querySelector("#catalog-feedback");
const numberFormat = new Intl.NumberFormat("ko-KR");

const productPhotos = {
  P01: "images/mug_photo.png",
  P02: "images/pouch_photo.png",
  P03: "images/note_photo.png",
};

function isProduct(value) {
  return value !== null
    && typeof value === "object"
    && typeof value.id === "string"
    && typeof value.name === "string"
    && Number.isFinite(value.price)
    && value.price >= 0;
}

function createProductCard(product) {
  const item = document.createElement("li");
  item.className = "product-card";

  const artwork = document.createElement("div");
  artwork.className = "product-art";
  const image = document.createElement("img");
  image.src = productPhotos[product.id];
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
  addButton.setAttribute("aria-label", `${product.name} 장바구니에 담기`);
  addButton.innerHTML = `
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 4v12M4 10h12"></path>
    </svg>`;
  addButton.addEventListener("click", () => {
    const nextCount = Number(cartCount.textContent) + 1;
    cartCount.textContent = String(nextCount);
    cartLink.setAttribute("aria-label", `장바구니, ${nextCount}개`);
    feedback.textContent = `장바구니에 담았어요: ${product.name}.`;
  });

  info.append(details, addButton);
  item.append(artwork, info);
  return item;
}

function showLoadError() {
  const item = document.createElement("li");
  item.className = "catalog-message catalog-message--error";
  item.textContent = "상품을 불러오지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요. ";

  const retryButton = document.createElement("button");
  retryButton.className = "retry-button";
  retryButton.type = "button";
  retryButton.textContent = "다시 시도";
  retryButton.addEventListener("click", loadProducts);
  item.append(retryButton);
  productList.replaceChildren(item);
}

async function loadProducts() {
  productList.setAttribute("aria-busy", "true");
  productList.replaceChildren();
  feedback.textContent = "";
  productTotal.textContent = "";

  const loadingMessage = document.createElement("li");
  loadingMessage.className = "catalog-message";
  loadingMessage.textContent = "상품을 불러오는 중입니다.";
  productList.append(loadingMessage);

  try {
    const response = await fetch("./products.json");
    if (!response.ok) {
      throw new Error(`products.json 요청 실패: ${response.status}`);
    }

    const products = await response.json();
    if (!Array.isArray(products) || !products.every(isProduct)) {
      throw new Error("products.json 상품 정보 형식이 올바르지 않습니다.");
    }

    productList.replaceChildren(...products.map(createProductCard));
    productTotal.textContent = `상품 ${products.length}개`;
    feedback.textContent = `${products.length}개 상품을 불러왔어요.`;
  } catch (error) {
    console.error("상품 목록을 불러오지 못했습니다.", error);
    showLoadError();
  } finally {
    productList.setAttribute("aria-busy", "false");
  }
}

loadProducts();
