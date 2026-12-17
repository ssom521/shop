import { MAX_QTY, MIN_QTY } from "./cart.js";
import { setupCart } from "./cart-panel.js";
import { filterProducts } from "./search.js";

const catalog = document.querySelector("#catalog");
const list = document.querySelector("#products");
const template = document.querySelector("#product-template");
const message = document.querySelector("#message");
const search = document.querySelector("#search");
const searchForm = document.querySelector("#search-form");
const searchButton = document.querySelector("#open-search");
const sort = document.querySelector("#sort");
const menu = document.querySelector("#shop-menu");
const menuButton = document.querySelector("#open-menu");
const savedButton = document.querySelector("#open-saved");
const cartButton = document.querySelector("#open-cart");
const detail = document.querySelector("#detail");
const detailCount = document.querySelector("#detail-count");
const detailMessage = detail.querySelector(".detail-message");
const toast = document.querySelector("#toast");
const savedKey = "baram-saved";
const saved = new Set();
let products = [];
let category = "";
let savedOnly = false;
let collectionIds = null;
let cart;
let selected;
let toastTimer;

function formatPrice(price) {
  return `${price.toLocaleString("ko-KR")}원`;
}

function notify(text, showCart = false) {
  if (detail.open) {
    detailMessage.textContent = text;
    return;
  }
  clearTimeout(toastTimer);
  toast.querySelector("span").textContent = text;
  toast.querySelector("button").hidden = !showCart;
  toast.classList.add("is-visible");
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), showCart ? 3000 : 5000);
}

function openPanel(panel) {
  toast.classList.remove("is-visible");
  panel.showModal();
  syncPlayback();
}

for (const panel of document.querySelectorAll("dialog")) {
  panel.addEventListener("close", syncPlayback);
  panel.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => panel.close());
  });
  panel.addEventListener("click", (event) => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom) panel.close();
  });
}

toast.querySelector("button").addEventListener("click", () => {
  cartButton.focus({ preventScroll: true });
  cartButton.click();
});

function setMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
}

menuButton.addEventListener("click", (event) => {
  setMenu(menu.hidden);
  if (!menu.hidden && event.detail === 0) menu.querySelector("button")?.focus();
});
document.addEventListener("click", (event) => {
  if (!menuButton.contains(event.target)) setMenu(false);
});
document.addEventListener("focusin", (event) => {
  if (!menuButton.contains(event.target) && !menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !menu.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});
document.querySelector("[data-about]").addEventListener("click", () => {
  const about = document.querySelector("#about");
  openPanel(about);
  about.scrollTop = 0;
});

// 사진과 진행 막대가 같은 시간 동안 움직입니다. 멈춘 뒤에는 그 지점부터 이어집니다.
const hero = document.querySelector(".hero");
const slides = [...hero.querySelectorAll(".slide")];
const indicators = hero.querySelectorAll(".slide-indicators button");
const playback = hero.querySelector(".playback");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let autoplay = !reducedMotion.matches;
let heroVisible = true;
let currentSlide = 0;

function syncPlayback() {
  const paused = !autoplay || !heroVisible || document.hidden || document.querySelector("dialog[open]");
  hero.classList.toggle("is-paused", Boolean(paused));
  playback.setAttribute("aria-label", autoplay ? "배너 자동 재생 일시 정지" : "배너 자동 재생 시작");
}

function showSlide(index, automatic = false) {
  const previous = slides[currentSlide];
  currentSlide = (index + slides.length) % slides.length;
  if (previous === slides[currentSlide]) return;
  previous.classList.add("is-leaving");
  slides.forEach((slide, i) => {
    const active = currentSlide === i;
    if (active) slide.classList.remove("is-leaving");
    slide.classList.toggle("is-active", active);
    slide.inert = !active;
    indicators[i].setAttribute("aria-pressed", String(active));
  });
  if (!automatic) {
    document.querySelector("#slide-status").textContent = slides[currentSlide].querySelector("h2").textContent;
  }
}

hero.addEventListener("transitionend", (event) => {
  if (event.target.matches(".slide.is-leaving") && event.propertyName === "opacity") {
    event.target.classList.remove("is-leaving");
  }
});
hero.addEventListener("animationend", (event) => {
  if (event.animationName === "slide-progress" && event.target === indicators[currentSlide]) {
    showSlide(currentSlide + 1, true);
  }
});
playback.addEventListener("click", () => {
  autoplay = !autoplay;
  syncPlayback();
});
hero.addEventListener("focusin", (event) => {
  if (event.target !== playback && event.target.matches(":focus-visible")) {
    autoplay = false;
    syncPlayback();
  }
});
reducedMotion.addEventListener("change", () => {
  autoplay = !reducedMotion.matches;
  syncPlayback();
});
document.addEventListener("visibilitychange", syncPlayback);
const bannerObserver = new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  syncPlayback();
});
bannerObserver.observe(hero);
syncPlayback();

hero.querySelector(".prev").addEventListener("click", () => showSlide(currentSlide - 1));
hero.querySelector(".next").addEventListener("click", () => showSlide(currentSlide + 1));
indicators.forEach((button, i) => button.addEventListener("click", () => showSlide(i)));
let touchStart;
hero.addEventListener("touchstart", (event) => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
hero.addEventListener("touchcancel", () => { touchStart = null; });
hero.addEventListener("touchend", (event) => {
  if (!touchStart) return;
  const dx = event.changedTouches[0].clientX - touchStart.clientX;
  const dy = event.changedTouches[0].clientY - touchStart.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
    showSlide(currentSlide + (dx < 0 ? 1 : -1));
  }
  touchStart = null;
});

function restoreSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey) || "[]");
    if (Array.isArray(ids)) {
      products.forEach(({ id }) => {
        if (ids.includes(id)) saved.add(id);
      });
    }
  } catch {
    notify("찜 목록을 불러오지 못했습니다.");
  }
}

function updateHeart(button, product) {
  button.setAttribute("aria-pressed", String(saved.has(product.id)));
  button.setAttribute("aria-label", `${product.name} 찜`);
}

function toggleSaved(product) {
  if (saved.has(product.id)) saved.delete(product.id);
  else saved.add(product.id);

  try {
    localStorage.setItem(savedKey, JSON.stringify([...saved]));
  } catch {
    notify("찜한 상품은 이 화면에서만 유지됩니다.");
  }
  const card = [...list.children].find((item) => item.dataset.id === product.id);
  if (card) updateHeart(card.querySelector(".save-button"), product);
  if (detail.open) {
    updateHeart(detail.querySelector(".save-button"), product);
  } else if (savedOnly) {
    const next = card.nextElementSibling || card.previousElementSibling;
    card.remove();
    updateCount();
    (next?.querySelector(".save-button") || catalog).focus();
  }
}

function setDetailQuantity(value) {
  detailCount.value = String(value);
  document.querySelector("#detail-minus").disabled = value <= MIN_QTY;
  document.querySelector("#detail-plus").disabled = value >= MAX_QTY;
  detailMessage.textContent = "";
}

function showDetails(product) {
  selected = product;
  detail.querySelector("img").src = product.image;
  detail.querySelector(".detail-category").textContent = product.category;
  detail.querySelector("h2").textContent = product.name;
  detail.querySelector(".detail-price").textContent = formatPrice(product.price);
  detail.querySelector(".detail-description").textContent = product.description;
  updateHeart(detail.querySelector(".save-button"), product);
  setDetailQuantity(MIN_QTY);
  openPanel(detail);
}

document.querySelector("#detail-minus").addEventListener("click", () => {
  setDetailQuantity(Number(detailCount.value) - 1);
});
document.querySelector("#detail-plus").addEventListener("click", () => {
  setDetailQuantity(Number(detailCount.value) + 1);
});
detail.querySelector(".save-button").addEventListener("click", () => toggleSaved(selected));
detail.addEventListener("close", () => {
  if (savedOnly && !saved.has(selected.id)) {
    renderProducts();
    catalog.focus({ preventScroll: true });
  }
});
document.querySelector("#detail-add").addEventListener("click", () => {
  detailMessage.textContent = "";
  const quantity = Number(detailCount.value);
  if (!cart.add(selected, quantity)) return;
  const warning = detailMessage.textContent;
  detail.close();
  cartButton.click();
  if (warning) document.querySelector("#cart-error").textContent = warning;
});

function createCard(product, index) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.dataset.id = product.id;
  const art = card.querySelector(".product-art");
  const image = art.querySelector("img");
  image.loading = index < 4 ? "eager" : "lazy";
  image.src = product.image;
  art.setAttribute("aria-label", `${product.name} 상세 보기`);
  art.addEventListener("click", () => showDetails(product));

  const title = card.querySelector(".product-name");
  title.textContent = product.name;
  title.addEventListener("click", () => showDetails(product));
  card.querySelector(".product-category").textContent = product.category;
  card.querySelector(".product-price").textContent = formatPrice(product.price);
  const heart = card.querySelector(".save-button");
  updateHeart(heart, product);
  heart.addEventListener("click", () => toggleSaved(product));

  const add = card.querySelector(".add-button");
  add.setAttribute("aria-label", `${product.name} 담기`);
  let timer;
  add.addEventListener("click", () => {
    toast.classList.remove("is-visible");
    if (!cart.add(product)) return;
    if (!toast.classList.contains("is-visible")) notify(`장바구니에 담았어요 · ${product.name}`, true);
    add.textContent = "담았어요";
    clearTimeout(timer);
    timer = setTimeout(() => { add.textContent = "담기"; }, 1200);
  });
  return card;
}

function updateCount() {
  document.querySelector("#product-total").textContent = `총 ${list.childElementCount}개`;
  if (list.childElementCount) message.textContent = "";
  else if (!products.length) message.textContent = "등록된 상품이 없습니다.";
  else if (savedOnly && !saved.size) message.textContent = "찜한 상품이 없습니다. 마음에 드는 상품의 하트를 눌러 보세요.";
  else if (search.value.trim()) message.textContent = "검색 결과가 없습니다. 다른 상품명을 입력해 보세요.";
  else message.textContent = "이 분류에 찜한 상품이 없습니다.";
}

const reveal = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-revealed");
      reveal.unobserve(entry.target);
    }
  }
}, { rootMargin: "0px 0px 40px" });

function renderProducts(animate = false) {
  if (!cart) return;
  const results = filterProducts(products, search.value).filter((product) =>
    (!category || product.category === category)
    && (!savedOnly || saved.has(product.id))
    && (!collectionIds || collectionIds.includes(product.id))
  );
  if (collectionIds && sort.value === "default") {
    results.sort((a, b) => collectionIds.indexOf(a.id) - collectionIds.indexOf(b.id));
  }
  if (sort.value === "asc") results.sort((a, b) => a.price - b.price);
  if (sort.value === "desc") results.sort((a, b) => b.price - a.price);
  if (sort.value === "name") results.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  reveal.disconnect();
  list.replaceChildren(...results.map(createCard));
  if (animate) {
    for (const card of list.children) reveal.observe(card);
  }
  updateCount();
  document.querySelectorAll(".catalog-bar .categories button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  });
}

function setView(nextCategory = "", { savedView = false, searching = false, collection = null } = {}) {
  savedOnly = savedView;
  savedButton.setAttribute("aria-pressed", String(savedOnly));
  collectionIds = collection ? collection.dataset.collection.split(" ") : null;
  const heading = document.querySelector("#selection-heading");
  heading.hidden = !savedOnly && !collection;
  heading.querySelector("h2").textContent = collection ? collection.querySelector("h3").textContent : "찜한 상품";
  document.querySelector(".catalog-bar .categories").hidden = Boolean(collection);
  category = nextCategory;
  search.value = "";
  searchForm.hidden = !searching;
  searchButton.setAttribute("aria-expanded", String(searching));
  renderProducts();
  catalog.scrollIntoView({ block: "start" });
  (searching ? search : catalog).focus({ preventScroll: true });
}

function setupCategories() {
  const categories = ["", ...new Set(products.map((product) => product.category))];
  for (const group of document.querySelectorAll(".categories")) {
    for (const value of categories) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = value || "전체";
      button.dataset.category = value;
      group.append(button);
    }
  }
}

document.querySelectorAll("[data-collection]").forEach((collection) => {
  collection.addEventListener("click", (event) => {
    event.preventDefault();
    setView("", { collection });
  });
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  event.preventDefault();
  if (button.closest(".catalog-bar")) {
    category = button.dataset.category;
    renderProducts();
  } else {
    button.closest("dialog")?.close();
    setView(button.dataset.category);
  }
});
savedButton.addEventListener("click", () => setView("", { savedView: !savedOnly }));
searchButton.addEventListener("click", () => setView("", { searching: searchForm.hidden }));
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderProducts();
  search.blur();
});
search.addEventListener("input", () => renderProducts());
search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !search.value) setView();
});
document.querySelector("#reset").addEventListener("click", () => {
  search.value = "";
  category = "";
  renderProducts();
  search.focus();
});
document.querySelector("#close-search").addEventListener("click", () => setView());
sort.addEventListener("change", () => renderProducts());
const layouts = document.querySelectorAll(".layout button");
layouts.forEach((button, index) => button.addEventListener("click", () => {
  list.classList.toggle("large", index === 1);
  layouts.forEach((option) => option.setAttribute("aria-pressed", String(option === button)));
}));

function isDisplayableProduct(value) {
  return value && typeof value.id === "string" && typeof value.name === "string"
    && Number.isInteger(value.price) && value.price >= 0
    && typeof value.category === "string" && typeof value.image === "string";
}

async function loadProducts() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) {
      message.textContent = "상품 데이터 형식이 올바르지 않습니다.";
      return;
    }
    products = data.filter(isDisplayableProduct);
    restoreSaved();
    setupCategories();
    cart = setupCart(products, { notify, openPanel });
    cartButton.disabled = false;
    renderProducts(true);
  } catch (error) {
    console.error("상품 데이터를 불러오지 못했습니다.", error);
    message.textContent = "상품을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
  } finally {
    list.setAttribute("aria-busy", "false");
  }
}

loadProducts();
