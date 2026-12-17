// 홈과 주문서에서 같은 로그인 화면을 사용합니다.
function element(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function field(title, type, autocomplete, maxLength) {
  const label = element("label", "field", title);
  const input = document.createElement("input");
  Object.assign(input, { type, autocomplete, maxLength, required: true });
  label.append(input);
  return input;
}

async function request(action, body) {
  const response = await fetch(`./api/${action}`, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  } : { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export function setupAccount({ onChange, showPanel, onClose, onNavigate }) {
  const trigger = document.querySelector("#open-account");
  const dialog = element("dialog", "account-panel");
  dialog.setAttribute("aria-labelledby", "account-title");
  const close = element("button", "icon-button account-close");
  close.setAttribute("aria-label", "내 계정 닫기");
  const content = element("div", "account-content");
  const title = element("h2", "");
  title.id = "account-title";
  const form = element("form", "account-form");
  form.method = "dialog";
  const name = field("이름", "text", "name", 30);
  const email = field("이메일", "email", "username", 254);
  const password = field("비밀번호", "password", "current-password", 128);
  password.minLength = 8;
  const submit = element("button", "filled");
  const note = element("p", "account-note", "연습용 계정으로 이용해 주세요. 이 기기의 바람상점 서버에만 가입됩니다.");
  form.append(name.parentNode, email.parentNode, password.parentNode, note, submit);

  const actions = element("div", "account-actions");
  const switchMode = element("button", "outline");
  const guest = element("button", "outline", "비회원으로 계속");
  switchMode.type = guest.type = "button";
  actions.append(switchMode, guest);

  const profile = element("div", "account-profile");
  const address = element("p", "");
  const logout = element("button", "text-link", "로그아웃");
  profile.append(address, element("p", "account-note", "찜과 장바구니는 이 브라우저에서만 유지됩니다."));
  for (const [key, label] of [["saved", "찜한 상품"], ["cart", "장바구니"]]) {
    const link = element("button", "account-link", label);
    link.addEventListener("click", () => {
      dialog.close();
      onNavigate(key);
    });
    profile.append(link);
  }
  profile.append(logout);
  const message = element("p", "form-message");
  message.role = "alert";
  content.append(element("span", "brand", "Baram"), title, message, form, actions, profile);
  dialog.append(close, content);
  document.body.append(dialog);

  let user;
  let signup = false;
  let busy = false;
  let available = false;
  let requestId = 0;
  function showMode(register) {
    signup = register;
    form.hidden = Boolean(user) || !available;
    profile.hidden = !user || !available;
    actions.hidden = Boolean(user);
    switchMode.hidden = !available;
    name.disabled = !signup;
    name.parentNode.hidden = !signup;
    password.autocomplete = signup ? "new-password" : "current-password";
    password.placeholder = signup ? "8자 이상" : "";
    password.value = "";
    note.hidden = !signup;
    title.textContent = user ? `${user.name}님` : signup ? "회원가입" : "로그인";
    address.textContent = user?.email || "";
    submit.textContent = signup ? "가입하고 로그인" : "로그인";
    switchMode.textContent = signup ? "로그인으로 돌아가기" : "회원가입";
    message.textContent = available ? "" : "회원 서버에 연결할 수 없습니다. 로컬 서버에서 로그인해 주세요. 비회원으로도 주문서를 볼 수 있습니다.";
  }

  function update(next) {
    user = next;
    const label = user ? "내 계정" : "로그인";
    trigger.setAttribute("aria-label", label);
    trigger.querySelector("span").textContent = label;
    trigger.classList.toggle("signed-in", Boolean(user));
    onChange?.(user);
  }

  async function refresh() {
    if (busy) return;
    const id = ++requestId;
    if (location.hostname.endsWith(".github.io")) return;
    try {
      const session = await request("session");
      if (id !== requestId) return;
      available = "user" in session;
      if (available) update(session.user);
    } catch {
      // 연결이 잠시 끊겨도 로그아웃으로 처리해 주문서를 비우지 않습니다.
      if (id === requestId) available = false;
    }
  }

  async function authenticate(action, data) {
    if (busy) return;
    busy = true;
    requestId++;
    submit.disabled = switchMode.disabled = guest.disabled = logout.disabled = true;
    message.textContent = "";
    try {
      const result = await request(action, data);
      update(result.user);
      dialog.close();
    } catch (error) {
      message.textContent = error instanceof TypeError || error instanceof SyntaxError
        ? "서버와 연결이 끊겼습니다. 다시 시도해 주세요." : error.message;
      message.scrollIntoView({ block: "nearest" });
    } finally {
      busy = false;
      submit.disabled = switchMode.disabled = guest.disabled = logout.disabled = false;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const credentials = { email: email.value.trim(), password: password.value };
    if (signup) credentials.name = name.value.trim();
    authenticate(signup ? "signup" : "login", credentials);
  });
  switchMode.addEventListener("click", () => {
    showMode(!signup);
    (signup ? name : email).focus();
  });
  logout.addEventListener("click", () => authenticate("logout", {}));
  guest.addEventListener("click", () => dialog.close());
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    form.reset();
    onClose?.();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  trigger.addEventListener("click", async () => {
    if (dialog.open || busy) return;
    await refresh();
    if (dialog.open) return;
    showMode(false);
    showPanel(dialog);
    dialog.scrollTop = 0;
    if (!form.hidden) email.focus({ preventScroll: true });
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !dialog.open) refresh();
  });
  refresh();
}
