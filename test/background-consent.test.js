import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

await import("../ai-utils.js");
const utils = globalThis.MayaAIUtils;
const backgroundSource = await readFile(new URL("../background.js", import.meta.url), "utf8");

function createBackground(settings, promptResult = "AI response") {
  let messageListener;
  const providerRequests = [];
  const context = vm.createContext({
    chrome: {
      runtime: {
        lastError: null,
        onMessage: {
          addListener(listener) {
            messageListener = listener;
          }
        },
        sendMessage(request, callback) {
          providerRequests.push(request);
          callback({ result: promptResult });
        }
      },
      storage: {
        local: {
          get(_keys, callback) {
            callback(settings);
          }
        }
      }
    },
    fetch() {
      throw new Error("Unexpected network request");
    },
    importScripts() {
      context.MayaAIUtils = utils;
    }
  });
  vm.runInContext(backgroundSource, context);
  return { messageListener, providerRequests };
}

function runAction(listener) {
  return new Promise((resolve) => {
    listener(
      { type: "RUN_AI_ACTION", action: "summarize", text: "Example source text" },
      {},
      resolve
    );
  });
}

test("background requires explicit consent before calling a provider", async () => {
  const { messageListener, providerRequests } = createBackground({
    provider: "chrome",
    features: { summary: true }
  });

  const response = await runAction(messageListener);

  assert.equal(response.consentRequired, true);
  assert.equal(response.provider, "chrome");
  assert.match(response.disclosure, /on this device/);
  assert.deepEqual(providerRequests, []);
});

test("background proceeds after consent matches the configured provider", async () => {
  const identity = utils.getDataUseConsentIdentity("chrome");
  const { messageListener, providerRequests } = createBackground({
    provider: "chrome",
    features: { summary: true },
    dataUseConsents: { chrome: identity }
  });

  const response = await runAction(messageListener);

  assert.equal(response.result, "AI response");
  assert.equal(providerRequests.length, 1);
  assert.equal(providerRequests[0].type, "RUN_CHROME_AI_PROMPT");
});
