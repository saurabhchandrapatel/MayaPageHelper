import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../popup.js", import.meta.url), "utf8");

function createElement(value = "") {
  const listeners = new Map();
  return {
    value,
    checked: false,
    hidden: false,
    disabled: false,
    textContent: "",
    style: {},
    closest: () => ({}),
    addEventListener(type, listener) {
      const callbacks = listeners.get(type) || [];
      callbacks.push(listener);
      listeners.set(type, callbacks);
    },
    fire(type) {
      for (const listener of listeners.get(type) || []) listener();
    }
  };
}

test("pasted API key is saved before the popup closes", () => {
  const ids = [
    "aiProvider", "apiKey", "summary", "quiz", "voice", "baseUrl", "model",
    "providerNote", "ollamaModelPicker", "ollamaModelSelect", "refreshOllamaModels",
    "ollamaModelStatus", "saveConfig", "saveStatus", "openOptions"
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, createElement()]));
  elements.aiProvider.value = "gemini";
  elements.model.closest = () => ({});
  const storedConfigs = [];
  let onReady;

  const context = vm.createContext({
    document: {
      addEventListener(_type, listener) {
        onReady = listener;
      },
      getElementById(id) {
        return elements[id];
      },
      querySelector() {
        return createElement();
      }
    },
    chrome: {
      storage: {
        local: {
          get(_keys, callback) {
            callback({});
          },
          set(settings, callback) {
            storedConfigs.push(settings);
            callback();
          }
        }
      },
      runtime: {
        lastError: undefined,
        openOptionsPage(callback) {
          callback();
        }
      }
    },
    MayaOllamaModelPicker: {
      attach() {
        return { syncProvider() {}, getModel: () => "" };
      }
    },
    clearTimeout,
    setTimeout
  });

  vm.runInContext(source, context);
  onReady();
  elements.apiKey.value = "AIza-example-key";
  elements.apiKey.fire("input");
  elements.apiKey.fire("blur");

  assert.equal(storedConfigs.at(-1).apiKey, "AIza-example-key");
  assert.equal(storedConfigs.at(-1).provider, "gemini");
});

test("custom provider shows URL, API key, and model fields", () => {
  const ids = [
    "aiProvider", "apiKey", "summary", "quiz", "voice", "baseUrl", "model",
    "providerNote", "ollamaModelPicker", "ollamaModelSelect", "refreshOllamaModels",
    "ollamaModelStatus", "saveConfig", "saveStatus", "openOptions"
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, createElement()]));
  const apiKeySection = {};
  const baseUrlSection = {};
  const modelSection = {};
  elements.aiProvider.value = "custom";
  elements.apiKey.closest = () => apiKeySection;
  elements.baseUrl.closest = () => baseUrlSection;
  elements.model.closest = () => modelSection;
  let onReady;

  const context = vm.createContext({
    document: {
      addEventListener(_type, listener) {
        onReady = listener;
      },
      getElementById(id) {
        return elements[id];
      },
      querySelector() {
        return createElement();
      }
    },
    chrome: {
      storage: {
        local: {
          get(_keys, callback) {
            callback({});
          },
          set(_settings, callback) {
            callback();
          }
        }
      },
      runtime: { lastError: undefined },
    },
    MayaOllamaModelPicker: {
      attach() {
        return { syncProvider() {}, getModel: () => "" };
      }
    },
    clearTimeout,
    setTimeout
  });

  vm.runInContext(source, context);
  onReady();

  assert.equal(apiKeySection.hidden, false);
  assert.equal(baseUrlSection.hidden, false);
  assert.equal(modelSection.hidden, false);
});
