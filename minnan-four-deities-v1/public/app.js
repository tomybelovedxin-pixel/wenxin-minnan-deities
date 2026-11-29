import {
  MAX_CUSTOM_DEITIES,
  createCustomDeity,
  createThrow,
  getAllDeities,
  getDeity,
  isValidDeityName,
  isValidQuestion,
  loadCustomDeities,
  saveCustomDeities
} from "./ritual.mjs";

const state = {
  tossing: false,
  hasTossed: false,
  customDeities: loadCustomDeities(),
  pendingImageDataUrl: ""
};

const views = new Map(
  [...document.querySelectorAll("[data-view]")].map((view) => [
    view.dataset.view,
    view
  ])
);

const elements = {
  deityGrid: document.querySelector("#deity-grid"),
  ritualName: document.querySelector("#ritual-deity-name"),
  ritualImage: document.querySelector("#ritual-deity-image"),
  ritualPortraitFrame: document.querySelector("#ritual-portrait-frame"),
  question: document.querySelector("#question"),
  questionCount: document.querySelector("#question-count"),
  questionError: document.querySelector("#question-error"),
  cupStage: document.querySelector("#cup-stage"),
  cupTagA: document.querySelector("#cup-tag-a"),
  cupTagB: document.querySelector("#cup-tag-b"),
  tossCaption: document.querySelector("#toss-caption"),
  throwButton: document.querySelector("#throw-button"),
  resultPanel: document.querySelector("#result-panel"),
  resultLabel: document.querySelector("#result-label"),
  resultFacesText: document.querySelector("#result-faces-text"),
  customModal: document.querySelector("#custom-modal"),
  customForm: document.querySelector("#custom-deity-form"),
  customName: document.querySelector("#custom-deity-name"),
  customFile: document.querySelector("#custom-deity-file"),
  customPreview: document.querySelector("#custom-preview"),
  customPreviewImg: document.querySelector("#custom-preview-img"),
  customError: document.querySelector("#custom-form-error")
};

function showView(name) {
  for (const [viewName, view] of views) {
    view.hidden = viewName !== name;
  }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
}

function renderDeities() {
  const fragment = document.createDocumentFragment();
  const deities = getAllDeities(state.customDeities);

  for (const deity of deities) {
    const cardWrap = document.createElement("div");
    cardWrap.className = "deity-card-shell";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "deity-card";
    button.dataset.deity = deity.id;
    button.setAttribute("aria-label", `选择${deity.name}`);

    const imageWrap = document.createElement("span");
    imageWrap.className = "deity-image-wrap";
    const image = document.createElement("img");
    image.src = deity.image;
    image.alt = `${deity.name}画卷`;
    image.decoding = "async";
    const fallback = document.createElement("span");
    fallback.className = "deity-fallback";
    fallback.textContent = "画卷暂未展开";
    image.addEventListener("error", () => {
      button.classList.add("image-error");
    });
    imageWrap.append(image, fallback);

    if (deity.custom) {
      const plaque = document.createElement("span");
      plaque.className = "custom-name-plaque";
      plaque.textContent = deity.name;
      imageWrap.append(plaque);
    }

    button.append(imageWrap);
    button.addEventListener("click", () => openRitual(deity.id));
    cardWrap.append(button);

    if (deity.custom) {
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "deity-remove-btn";
      removeBtn.title = `移除自定义神明：${deity.name}`;
      removeBtn.setAttribute("aria-label", `移除${deity.name}`);
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        removeCustomDeity(deity.id);
      });
      cardWrap.append(removeBtn);
    }

    fragment.append(cardWrap);
  }

  if (state.customDeities.length < MAX_CUSTOM_DEITIES) {
    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.className = "deity-card deity-add-card";
    addButton.id = "add-custom-deity-btn";
    addButton.setAttribute("aria-label", "自定义导入神明图片");
    addButton.innerHTML = `
      <span class="add-card-inner">
        <span class="add-card-seal" aria-hidden="true">＋</span>
        <span class="add-card-title">自定义请入</span>
        <span class="add-card-desc">导入本地神明图片<br>纯离线缓存于本机</span>
      </span>
    `;
    addButton.addEventListener("click", openCustomModal);
    fragment.append(addButton);
  }

  elements.deityGrid.replaceChildren(fragment);
}

function removeCustomDeity(id) {
  state.customDeities = state.customDeities.filter((item) => item.id !== id);
  saveCustomDeities(state.customDeities);
  renderDeities();
}

function openCustomModal() {
  state.pendingImageDataUrl = "";
  elements.customForm.reset();
  elements.customError.textContent = "";
  elements.customPreview.hidden = true;
  elements.customPreviewImg.src = "";
  elements.customModal.hidden = false;
  requestAnimationFrame(() => elements.customName.focus());
}

function closeCustomModal() {
  elements.customModal.hidden = true;
  state.pendingImageDataUrl = "";
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("无法解析该图片文件"));
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

async function handleCustomFileChange() {
  elements.customError.textContent = "";
  const file = elements.customFile.files?.[0];
  if (!file) {
    state.pendingImageDataUrl = "";
    elements.customPreview.hidden = true;
    return;
  }
  if (!file.type.startsWith("image/")) {
    elements.customError.textContent = "请选择 JPG、PNG 或 WebP 格式的图片文件。";
    return;
  }
  try {
    const dataUrl = await compressImageFile(file);
    state.pendingImageDataUrl = dataUrl;
    elements.customPreviewImg.src = dataUrl;
    elements.customPreview.hidden = false;
  } catch (err) {
    elements.customError.textContent = err.message || "图片处理失败，请换一张图片重试。";
  }
}

function handleCustomSubmit(event) {
  event.preventDefault();
  const name = elements.customName.value.trim();
  if (!isValidDeityName(name)) {
    elements.customError.textContent = "请输入 1 至 16 字的神明称呼。";
    elements.customName.focus();
    return;
  }
  if (!state.pendingImageDataUrl) {
    elements.customError.textContent = "请先选择一张本地图片。";
    elements.customFile.focus();
    return;
  }
  try {
    const deity = createCustomDeity({
      name,
      image: state.pendingImageDataUrl,
      seatedImage: state.pendingImageDataUrl
    });
    const nextList = [...state.customDeities, deity];
    saveCustomDeities(nextList);
    state.customDeities = nextList;
    closeCustomModal();
    renderDeities();
  } catch {
    elements.customError.textContent = "本机缓存空间不足，请先移除旧的自定义画卷或换一张更小的图片。";
  }
}

function resetRitual() {
  state.tossing = false;
  state.hasTossed = false;
  elements.question.value = "";
  elements.questionCount.textContent = "0 / 200";
  elements.questionError.textContent = "";
  elements.resultPanel.hidden = true;
  elements.resultPanel.dataset.state = "idle";
  elements.resultPanel.dataset.result = "";
  elements.resultLabel.textContent = "";
  elements.resultFacesText.textContent = "";
  elements.cupStage.className = "cup-stage";
  elements.cupStage.dataset.faceA = "flat";
  elements.cupStage.dataset.faceB = "flat";
  elements.cupTagA.textContent = "";
  elements.cupTagB.textContent = "";
  elements.cupStage.style.removeProperty("--rest-rot-a");
  elements.cupStage.style.removeProperty("--rest-rot-b");
  elements.tossCaption.textContent = "写下问题后，掷杯一次";
  elements.throwButton.disabled = false;
  elements.throwButton.hidden = false;
}

function openRitual(id) {
  const deity = getDeity(id, state.customDeities);
  resetRitual();
  elements.ritualName.textContent = deity.name;
  elements.ritualPortraitFrame.classList.remove("image-error");
  elements.ritualImage.src = deity.seatedImage;
  elements.ritualImage.alt = `${deity.name}画卷`;
  showView("ritual");
  requestAnimationFrame(() => elements.question.focus({ preventScroll: true }));
}

function backHome() {
  resetRitual();
  showView("home");
}

function continueRitual() {
  resetRitual();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  elements.question.scrollIntoView({
    block: "center",
    behavior: reduceMotion ? "auto" : "smooth"
  });
  elements.question.focus({ preventScroll: true });
}

function cryptoRandom() {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    globalThis.crypto.getRandomValues(values);
    return values[0] / 0x1_0000_0000;
  }
  return Math.random();
}

function faceName(face) {
  return face === "flat" ? "平面" : "凸面";
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function faceTag(face) {
  return face === "flat" ? "平 · 阳" : "凸 · 阴";
}

function renderResult(outcome) {
  elements.cupStage.dataset.faceA = outcome.faceA;
  elements.cupStage.dataset.faceB = outcome.faceB;
  elements.cupTagA.textContent = faceTag(outcome.faceA);
  elements.cupTagB.textContent = faceTag(outcome.faceB);
  elements.resultLabel.textContent = outcome.label;
  elements.resultFacesText.textContent = `${faceName(outcome.faceA)} · ${faceName(outcome.faceB)}`;
  elements.resultPanel.dataset.result = outcome.result;
  elements.resultPanel.dataset.state = "complete";
  elements.resultPanel.hidden = false;
}

async function tossCups() {
  if (state.tossing || state.hasTossed) {
    return;
  }

  const question = elements.question.value;
  if (!isValidQuestion(question)) {
    elements.questionError.textContent =
      Array.from(question.trim()).length > 200
        ? "问题最多 200 字。"
        : "请先写下您想请示的问题。";
    elements.question.focus();
    return;
  }

  state.tossing = true;
  state.hasTossed = true;
  elements.questionError.textContent = "";
  elements.throwButton.disabled = true;
  elements.throwButton.hidden = true;
  elements.resultPanel.hidden = true;
  elements.resultPanel.dataset.state = "tossing";
  elements.tossCaption.textContent = "两片筊杯起落回旋……";

  const outcome = createThrow(cryptoRandom);
  const restRotA = (-14 - Math.round(cryptoRandom() * 12)) + "deg";
  const restRotB = (10 + Math.round(cryptoRandom() * 14)) + "deg";
  elements.cupStage.style.setProperty("--rest-rot-a", restRotA);
  elements.cupStage.style.setProperty("--rest-rot-b", restRotB);
  elements.cupStage.dataset.faceA = outcome.faceA;
  elements.cupStage.dataset.faceB = outcome.faceB;
  elements.cupTagA.textContent = "";
  elements.cupTagB.textContent = "";
  elements.cupStage.className = "cup-stage is-tossing";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion) {
    await wait(1820);
  }

  elements.cupStage.className = "cup-stage is-settled";
  elements.tossCaption.textContent = `杯已落定 · ${faceName(outcome.faceA)} / ${faceName(outcome.faceB)}`;
  renderResult(outcome);
  state.tossing = false;
}

function bindEvents() {
  elements.ritualImage.addEventListener("error", () => {
    elements.ritualPortraitFrame.classList.add("image-error");
  });
  elements.question.addEventListener("input", () => {
    elements.questionCount.textContent =
      `${Array.from(elements.question.value).length} / 200`;
    elements.questionError.textContent = "";
  });
  elements.throwButton.addEventListener("click", tossCups);
  document.querySelector("#continue-button").addEventListener("click", continueRitual);
  document.querySelector("#back-home").addEventListener("click", backHome);
  document.querySelector("#brand-home").addEventListener("click", (event) => {
    event.preventDefault();
    backHome();
  });

  document.querySelector("#custom-modal-close").addEventListener("click", closeCustomModal);
  document.querySelector("#custom-cancel").addEventListener("click", closeCustomModal);
  elements.customModal.addEventListener("click", (event) => {
    if (event.target === elements.customModal) {
      closeCustomModal();
    }
  });
  elements.customFile.addEventListener("change", handleCustomFileChange);
  elements.customForm.addEventListener("submit", handleCustomSubmit);
}

renderDeities();
bindEvents();
document.body.dataset.ready = "true";

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
