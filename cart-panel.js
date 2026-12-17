import { addItem, removeItem, setQuantity, summarize, total, MIN_QTY, MAX_QTY } from "./cart.js";
import { loadCart, saveCart } from "./storage.js";

const formatPrice = (value) => `${value.toLocaleString("ko-KR")}원`;

function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(className, text, label) {
  const node = element("button", className, text);
  node.type = "button";
  node.setAttribute("aria-label", label);
  return node;
}

export function setupCart(products, { notify, openPanel }) {
  const trigger = document.querySelector("#open-cart");
  const panel = document.querySelector("#cart-section");
  const list = document.querySelector("#cart");
  const errorMessage = document.querySelector("#cart-error");
  const empty = element("li", "cart-empty", "장바구니가 비어 있습니다.");
  const rows = new Map();
  let cart = [];

  try {
    const restored = loadCart(localStorage, products);
    cart = restored.cart;
    if (restored.warning) notify(restored.warning);
  } catch {
    notify("저장된 장바구니를 불러오지 못했습니다.");
  }

  function update(change) {
    errorMessage.textContent = "";
    try {
      cart = change();
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      const message = `상품별 수량은 ${MIN_QTY}~${MAX_QTY} 사이의 정수만 가능합니다.`;
      if (panel.open) errorMessage.textContent = message;
      else notify(message);
      render();
      return false;
    }

    render();
    try {
      saveCart(localStorage, cart);
    } catch {
      const message = "장바구니를 저장할 수 없어 새로고침하면 변경 내용이 사라집니다.";
      if (panel.open) errorMessage.textContent = message;
      notify(message);
    }
    return true;
  }

  function createRow(product) {
    const { id, name } = product;
    const item = element("li", "cart-item");
    const photo = element("img", "cart-photo");
    photo.src = product.image;
    photo.alt = "";
    const details = element("div", "cart-details");
    const price = element("span", "cart-product-price");
    const controls = element("div", "cart-quantity");
    const minus = button("cart-minus", "−", `${name} 수량 줄이기`);
    const plus = button("cart-plus", "+", `${name} 수량 늘리기`);
    const input = element("input", "cart-quantity-input");
    input.type = "number";
    input.min = String(MIN_QTY);
    input.max = String(MAX_QTY);
    input.inputMode = "numeric";
    input.setAttribute("aria-label", `${name} 수량`);
    input.setAttribute("aria-describedby", "cart-error");

    function commitQuantity(value) {
      update(() => setQuantity(cart, id, value));
    }

    minus.addEventListener("click", () => commitQuantity(input.valueAsNumber - 1));
    plus.addEventListener("click", () => commitQuantity(input.valueAsNumber + 1));
    input.addEventListener("change", () => commitQuantity(input.valueAsNumber));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitQuantity(input.valueAsNumber);
      }
    });

    const remove = button("cart-remove-button", "삭제", `${name} 삭제`);
    remove.addEventListener("click", () => {
      const index = cart.findIndex((entry) => entry.productId === id);
      rows.delete(id);
      update(() => removeItem(cart, id));
      const next = cart[index] ?? cart[index - 1];
      const target = next ? rows.get(next.productId).remove : document.querySelector("#keep-shopping");
      target.focus();

      // 실제 삭제와 저장은 즉시 끝내고 화면에서만 잠시 사라지는 효과를 줍니다.
      item.inert = true;
      item.classList.add("is-removing");
      Promise.allSettled(item.getAnimations().map((animation) => animation.finished))
        .then(() => item.remove());
    });

    controls.append(minus, input, plus);
    details.append(element("span", "cart-product-name", name), price, controls);
    item.append(photo, details, remove);
    list.append(item);
    return { input, minus, plus, price, remove };
  }

  function render() {
    if (cart.length) empty.remove();
    else list.append(empty);

    // 수량만 바뀌었을 때는 기존 입력칸과 키보드 초점을 유지합니다.
    for (const { productId, quantity } of cart) {
      const product = products.find((item) => item.id === productId);
      if (!rows.has(productId)) rows.set(productId, createRow(product));
      const row = rows.get(productId);
      row.input.value = String(quantity);
      row.price.textContent = formatPrice(total([{ price: product.price, qty: quantity }]));
      const focused = document.activeElement;
      row.minus.disabled = quantity === MIN_QTY;
      row.plus.disabled = quantity === MAX_QTY;
      if ((focused === row.minus && row.minus.disabled) || (focused === row.plus && row.plus.disabled)) {
        row.input.focus({ preventScroll: true });
      }
    }

    const count = cart.reduce((sum, line) => sum + line.quantity, 0);
    document.querySelector("#cart-count").textContent = String(count);
    trigger.setAttribute("aria-label", `장바구니, ${count}개`);
    const totals = summarize(cart, products);
    document.querySelector("#cart-totals").hidden = cart.length === 0;
    document.querySelector("#subtotal").textContent = formatPrice(totals.subtotal);
    document.querySelector("#shipping").textContent = formatPrice(totals.shipping);
    document.querySelector("#summary").textContent = formatPrice(totals.payable);
  }

  trigger.addEventListener("click", () => {
    errorMessage.textContent = "";
    openPanel(panel);
  });
  render();
  return {
    add(product, quantity = 1) {
      return update(() => addItem(cart, product.id, quantity));
    },
  };
}
