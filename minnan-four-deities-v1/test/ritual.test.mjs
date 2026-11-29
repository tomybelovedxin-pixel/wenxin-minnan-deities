import assert from "node:assert/strict";
import test from "node:test";

import {
  DEITIES,
  createCustomDeity,
  createThrow,
  getAllDeities,
  getDeity,
  isValidDeityName,
  isValidQuestion,
  loadCustomDeities,
  resolveFaces,
  saveCustomDeities
} from "../public/ritual.mjs";


test("defines two built-in deity illustrations (妈祖 & 观音菩萨) with relative paths", () => {
  assert.deepEqual(
    DEITIES.map((deity) => deity.name),
    ["妈祖", "观音菩萨"]
  );
  assert.deepEqual(
    DEITIES.map((deity) => deity.image),
    [
      "./assets/deities/mazu.jpg",
      "./assets/deities/guanyin.jpg"
    ]
  );
  assert.deepEqual(
    DEITIES.map((deity) => deity.seatedImage),
    [
      "./assets/deities/seated-mazu.jpg",
      "./assets/deities/seated-guanyin.jpg"
    ]
  );
  assert.equal(DEITIES.every((deity) => deity.custom === false), true);
  assert.equal(getDeity("guanyin").name, "观音菩萨");
  assert.throws(() => getDeity("unknown"), /未知神明/);
});


test("supports creating, persisting, and looking up custom deities offline", () => {
  const custom = createCustomDeity({
    id: "custom-guandi",
    name: "关帝爷",
    image: "data:image/jpeg;base64,/9j/test"
  });
  assert.equal(custom.custom, true);
  assert.equal(custom.seatedImage, custom.image);

  const mem = new Map();
  const fakeStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v))
  };
  saveCustomDeities([custom], fakeStorage);
  const loaded = loadCustomDeities(fakeStorage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].name, "关帝爷");
  assert.equal(getDeity("custom-guandi", loaded).name, "关帝爷");
  assert.equal(getAllDeities(loaded).length, 3);

  assert.equal(isValidDeityName("土地公"), true);
  assert.equal(isValidDeityName("   "), false);
  assert.equal(isValidDeityName("一".repeat(17)), false);
  assert.throws(() => createCustomDeity({ name: "", image: "data:image/png;base64,a" }));
  assert.throws(() => createCustomDeity({ name: "关帝爷", image: "" }));
});


test("maps two flat faces to 笑杯", () => {
  assert.deepEqual(resolveFaces("flat", "flat"), {
    faceA: "flat",
    faceB: "flat",
    result: "xiao",
    label: "笑杯"
  });
});


test("maps two round faces to 阴杯", () => {
  assert.deepEqual(resolveFaces("round", "round"), {
    faceA: "round",
    faceB: "round",
    result: "yin",
    label: "阴杯"
  });
});


test("maps one flat and one round face to 圣杯 in either order", () => {
  assert.equal(resolveFaces("flat", "round").label, "圣杯");
  assert.equal(resolveFaces("round", "flat").label, "圣杯");
});


test("generates each cup from a separate random value", () => {
  const values = [0.1, 0.9];
  const result = createThrow(() => values.shift());
  assert.deepEqual(result, {
    faceA: "flat",
    faceB: "round",
    result: "sheng",
    label: "圣杯"
  });
});


test("rejects invalid faces and random sources", () => {
  assert.throws(() => resolveFaces("edge", "flat"), /无效杯面/);
  assert.throws(() => createThrow(() => Number.NaN), /随机值/);
});


test("accepts questions from 1 to 200 characters", () => {
  assert.equal(isValidQuestion("问"), true);
  assert.equal(isValidQuestion("  问  "), true);
  assert.equal(isValidQuestion(""), false);
  assert.equal(isValidQuestion("   "), false);
  assert.equal(isValidQuestion("问".repeat(200)), true);
  assert.equal(isValidQuestion("问".repeat(201)), false);
});
