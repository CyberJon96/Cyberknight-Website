import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../../js/main.js", import.meta.url), "utf8");

async function runSite({ crypto, blockedStorage = false, blockedWrites = false, existing = false } = {}) {
  const beacons = [];
  const formListeners = {};
  const makeStorage = () => {
    const values = new Map();
    return {
      getItem: (key) => existing ? `existing-${key}` : values.get(key),
      setItem: (key, value) => {
        if (blockedWrites) throw new Error("Storage blocked");
        values.set(key, value);
      },
    };
  };
  const window = {
    crypto,
    matchMedia: () => ({ matches: true }),
    addEventListener() {},
    location: { protocol: "https:", hostname: "example.test", pathname: "/", search: "" },
    screen: { width: 800, height: 600 },
    innerWidth: 800,
    innerHeight: 600,
  };
  for (const key of ["sessionStorage", "localStorage"]) {
    Object.defineProperty(window, key, {
      get: blockedStorage ? () => { throw new Error("Storage denied"); } : () => storage[key],
    });
  }
  const storage = { sessionStorage: makeStorage(), localStorage: makeStorage() };
  const context = vm.createContext({
    window,
    document: {
      getElementById: (id) => id === "requestForm"
        ? { addEventListener: (event, listener) => { formListeners[event] = listener; } }
        : null,
      querySelectorAll: () => [],
      documentElement: { scrollTop: 0, scrollHeight: 600 },
      referrer: "",
    },
    navigator: {
      sendBeacon: (url, body) => { beacons.push({ url, body }); return true; },
      language: "en-US",
    },
    Blob,
    URLSearchParams,
    Math: Object.assign(Object.create(Math), { random: () => { throw new Error("Weak randomness used"); } }),
  });
  vm.runInContext(source, context);
  return {
    payloads: await Promise.all(beacons.map(async ({ body }) => JSON.parse(await body.text()))),
    formListeners,
  };
}

test("uses Web Crypto UUIDs for new analytics identifiers", async () => {
  let next = 0;
  const result = await runSite({ crypto: { randomUUID: () => `uuid-${++next}` } });
  assert.equal(result.payloads.length, 1);
  assert.equal(result.payloads[0].sessionId, "uuid-1");
  assert.equal(result.payloads[0].visitorId, "uuid-2");
});

test("uses getRandomValues when randomUUID is unavailable", async () => {
  let calls = 0;
  const result = await runSite({ crypto: { getRandomValues: (bytes) => { bytes.fill(++calls); return bytes; } } });
  assert.equal(calls, 2);
  assert.equal(result.payloads[0].sessionId, `sk-${"01".repeat(16)}`);
  assert.equal(result.payloads[0].visitorId, `sk-${"02".repeat(16)}`);
});

test("keeps existing analytics identifiers without requesting new randomness", async () => {
  const result = await runSite({ existing: true });
  assert.equal(result.payloads[0].sessionId, "existing-sentinelKeepSessionId");
});

for (const flag of ["blockedStorage", "blockedWrites"]) {
  test(`${flag} preserves analytics in memory and form initialization`, async () => {
    const result = await runSite({ [flag]: true, crypto: { randomUUID: () => "secure-id" } });
    assert.equal(result.payloads[0].sessionId, "secure-id");
    assert.equal(typeof result.formListeners.submit, "function");
  });
}

for (const crypto of [undefined, {}, { randomUUID: () => { throw new Error("Unavailable"); } }]) {
  test("unavailable secure randomness skips analytics and preserves form initialization", async () => {
    const result = await runSite({ crypto });
    assert.equal(result.payloads.length, 0);
    assert.equal(typeof result.formListeners.submit, "function");
  });
}
