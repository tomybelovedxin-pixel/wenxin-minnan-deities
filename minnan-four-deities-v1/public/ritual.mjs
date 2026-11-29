const rawDeities = [
  {
    id: "mazu",
    name: "妈祖",
    image: "./assets/deities/mazu.jpg",
    seatedImage: "./assets/deities/seated-mazu.jpg",
    custom: false
  },
  {
    id: "guanyin",
    name: "观音菩萨",
    image: "./assets/deities/guanyin.jpg",
    seatedImage: "./assets/deities/seated-guanyin.jpg",
    custom: false
  }
];

export const CUSTOM_DEITIES_STORAGE_KEY = "wenxin_custom_deities_v1";
export const MAX_CUSTOM_DEITIES = 8;

const deitiesById = new Map(rawDeities.map((deity) => [deity.id, deity]));
const FACE_KEY = {
  "flat:flat": { result: "xiao", label: "笑杯" },
  "round:round": { result: "yin", label: "阴杯" },
  "flat:round": { result: "sheng", label: "圣杯" },
  "round:flat": { result: "sheng", label: "圣杯" }
};

export const DEITIES = Object.freeze(
  rawDeities.map((deity) => Object.freeze({ ...deity }))
);

export function isValidDeityName(value) {
  if (typeof value !== "string") {
    return false;
  }
  const length = Array.from(value.trim()).length;
  return length >= 1 && length <= 16;
}

export function createCustomDeity({ id, name, image, seatedImage }) {
  if (!isValidDeityName(name)) {
    throw new Error("神明称呼需为 1 至 16 字");
  }
  const cleanImage = typeof image === "string" ? image.trim() : "";
  if (!cleanImage) {
    throw new Error("请先选择神明图片");
  }
  const cleanSeated = typeof seatedImage === "string" && seatedImage.trim()
    ? seatedImage.trim()
    : cleanImage;
  const cleanId =
    typeof id === "string" && id.trim()
      ? id.trim()
      : `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return Object.freeze({
    id: cleanId,
    name: name.trim(),
    image: cleanImage,
    seatedImage: cleanSeated,
    custom: true
  });
}

export function loadCustomDeities(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function") {
    return [];
  }
  try {
    const raw = storage.getItem(CUSTOM_DEITIES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    const items = [];
    for (const entry of parsed.slice(0, MAX_CUSTOM_DEITIES)) {
      if (entry && isValidDeityName(entry.name) && typeof entry.image === "string" && entry.image) {
        items.push(createCustomDeity(entry));
      }
    }
    return items;
  } catch {
    return [];
  }
}

export function saveCustomDeities(deities, storage = globalThis.localStorage) {
  if (!storage || typeof storage.setItem !== "function") {
    return false;
  }
  const normalized = (Array.isArray(deities) ? deities : [])
    .slice(0, MAX_CUSTOM_DEITIES)
    .map((item) => ({
      id: item.id,
      name: item.name,
      image: item.image,
      seatedImage: item.seatedImage || item.image,
      custom: true
    }));
  storage.setItem(CUSTOM_DEITIES_STORAGE_KEY, JSON.stringify(normalized));
  return true;
}

export function getAllDeities(customDeities = []) {
  return [...DEITIES, ...(Array.isArray(customDeities) ? customDeities : [])];
}

export function getDeity(id, customDeities = []) {
  const builtin = deitiesById.get(id);
  if (builtin) {
    return builtin;
  }
  const custom = (Array.isArray(customDeities) ? customDeities : []).find(
    (item) => item && item.id === id
  );
  if (custom) {
    return custom;
  }
  throw new Error(`未知神明：${id}`);
}

export function resolveFaces(faceA, faceB) {
  if (!["flat", "round"].includes(faceA) || !["flat", "round"].includes(faceB)) {
    throw new Error(`无效杯面：${faceA}, ${faceB}`);
  }
  const outcome = FACE_KEY[`${faceA}:${faceB}`];
  return {
    faceA,
    faceB,
    result: outcome.result,
    label: outcome.label
  };
}

export function createThrow(randomValue) {
  if (typeof randomValue !== "function") {
    throw new Error("随机值必须是函数");
  }
  const first = Number(randomValue());
  const second = Number(randomValue());
  if (
    !Number.isFinite(first) ||
    !Number.isFinite(second) ||
    first < 0 ||
    first >= 1 ||
    second < 0 ||
    second >= 1
  ) {
    throw new Error("随机值必须位于 0 到小于 1 的范围");
  }
  return resolveFaces(
    first < 0.5 ? "flat" : "round",
    second < 0.5 ? "flat" : "round"
  );
}

export function isValidQuestion(value) {
  if (typeof value !== "string") {
    return false;
  }
  const length = Array.from(value.trim()).length;
  return length >= 1 && length <= 200;
}
