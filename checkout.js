import { setupAccount } from "./account.js";
import { MAX_QTY, MIN_QTY, summarize, toLines, total } from "./cart.js";
import { directOrder, formatPrice } from "./shop-tools.js";
import { loadCart, STORAGE_KEY } from "./storage.js";

const byId = id => document.getElementById(id);
const form = byId("order-form");
const status = byId("order-status");
const params = new URLSearchParams(location.search);
const direct = params.has("product") || params.has("qty");
const review = byId("order-review");
const buyer = byId("buyer");
const recipient = byId("recipient");
const same = byId("same-buyer");
let products;
let account;

function resetReview() {
  review.hidden = true;
  byId("review-delivery").textContent = "";
  byId("review-message").textContent = "";
  byId("review-payment").textContent = "";
  form.querySelector("[type=submit]").hidden = false;
}

function syncRecipient() {
  if (same.checked) recipient.value = buyer.value;
}

setupAccount({
  showPanel: dialog => dialog.showModal(),
  onNavigate: key => location.assign(`./#${key}`),
  onChange(user) {
    if (user?.email === account?.email) return;
    if (account) {
      form.reset();
      byId("custom-request").parentNode.hidden = true;
      byId("gift").hidden = true;
      previewCard();
    }
    account = user;
    byId("member-status").textContent = user ? "회원 주문" : "비회원 주문";
    buyer.value = user?.name || "";
    byId("order-email").value = user?.email || "";
    syncRecipient();
    resetReview();
  },
});

function showStatus(text) {
  form.hidden = true;
  status.hidden = false;
  status.querySelector("p").textContent = text;
  status.querySelector("a").hidden = false;
}

function displayOrder() {
  let cart;
  if (direct) {
    cart = directOrder(params, products);
  } else {
    try {
      cart = loadCart(localStorage, products).cart;
    } catch {
      showStatus("장바구니를 읽을 수 없습니다. 브라우저의 저장 설정을 확인해 주세요.");
      return;
    }
  }
  if (!cart.length) {
    showStatus(direct ? "상품 또는 수량을 확인해 주세요." : "장바구니가 비어 있습니다.");
    return;
  }

  const rows = toLines(cart, products);
  byId("edit-cart").hidden = direct;
  byId("direct-quantity").hidden = !direct;
  if (direct) {
    const quantity = rows[0].qty;
    byId("order-count").value = String(quantity);
    byId("order-minus").disabled = quantity <= MIN_QTY;
    byId("order-plus").disabled = quantity >= MAX_QTY;
  }
  const list = byId("order-items");
  list.replaceChildren();
  for (const line of rows) {
    const li = byId("order-item").content.firstElementChild.cloneNode(true);
    li.querySelector("img").src = products.find(product => product.id === line.productId).image;
    li.querySelector("h3").textContent = line.name;
    li.querySelector("span").textContent = `${line.qty}개`;
    li.querySelector("strong").textContent = formatPrice(total([line]));
    list.append(li);
  }
  const totals = summarize(cart, products);
  byId("pieces").textContent = rows.reduce((sum, line) => sum + line.qty, 0);
  byId("subtotal").textContent = formatPrice(totals.subtotal);
  byId("shipping").textContent = totals.shipping ? formatPrice(totals.shipping) : "무료";
  byId("payable").textContent = formatPrice(totals.payable);
  resetReview();
  form.hidden = false;
  status.hidden = true;
}

function changeQuantity(step) {
  const quantity = Number(params.get("qty")) + step;
  params.set("qty", String(quantity));
  history.replaceState(null, "", `?${params}`);
  displayOrder();
}
byId("order-minus").addEventListener("click", () => changeQuantity(-1));
byId("order-plus").addEventListener("click", () => changeQuantity(1));

buyer.addEventListener("input", syncRecipient);
recipient.addEventListener("input", () => { same.checked = false; });
same.addEventListener("change", () => {
  if (same.checked) syncRecipient();
  else {
    recipient.value = "";
    recipient.focus();
  }
});
const request = byId("request");
const custom = byId("custom-request");
request.addEventListener("change", () => {
  custom.parentNode.hidden = request.value !== "custom";
  if (!custom.parentNode.hidden) custom.focus();
});

const gift = byId("send-gift");
const card = byId("gift-text");
function previewCard() {
  byId("gift-preview").textContent = card.value || "당신의 일상에 작은 바람이 닿기를.";
  byId("gift-length").textContent = `${card.value.length} / 80`;
}
gift.addEventListener("change", () => {
  byId("gift").hidden = !gift.checked;
  if (gift.checked) {
    previewCard();
    card.focus();
  }
});
card.addEventListener("input", previewCard);

// 이 폼은 화면에서만 확인합니다. 배송지와 선물 메시지를 전송하거나 기록하지 않습니다.
form.addEventListener("input", resetReview);
form.addEventListener("submit", event => {
  event.preventDefault();
  const address = [byId("street").value, byId("unit").value].join(" ").trim();
  const memo = request.value === "custom" ? custom.value : request.value;
  byId("review-delivery").textContent = `${recipient.value} · ${byId("phone").value}\n(${byId("zip").value}) ${address}`;
  byId("review-message").textContent = [memo, gift.checked && card.value.trim() && `선물 메시지 · ${card.value}`].filter(Boolean).join("\n");
  byId("review-payment").textContent = `${form.elements.method.value} · ${byId("payable").textContent} 예정`;
  form.querySelector("[type=submit]").hidden = true;
  review.hidden = false;
  review.focus();
});
byId("revise").addEventListener("click", () => {
  resetReview();
  buyer.focus();
});

async function loadOrder() {
  try {
    const response = await fetch("./products.json");
    if (!response.ok) throw new Error();
    products = await response.json();
    displayOrder();
  } catch {
    showStatus("상품 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
}
window.addEventListener("storage", event => {
  if (!direct && products && (event.key === STORAGE_KEY || event.key === null)) displayOrder();
});
window.addEventListener("pageshow", event => {
  if (event.persisted) loadOrder();
});
loadOrder();
