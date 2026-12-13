import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../floatingBubble.js", import.meta.url), "utf8");

function createElement(tagName) {
  const listeners = new Map();
  return {
    tagName,
    style: {},
    children: [],
    contentWindow: {},
    addEventListener(type, listener) {
      const callbacks = listeners.get(type) || [];
      callbacks.push(listener);
      listeners.set(type, callbacks);
    },
    removeEventListener() {},
    setAttribute() {},
    appendChild(child) {
      this.children.push(child);
    },
    querySelector() {
      return { style: {} };
    },
    remove() {},
    fire(type) {
      for (const listener of listeners.get(type) || []) listener();
    }
  };
}

function loadFloatingBubble() {
  const frames = [];
  const aiBubble = createElement("button");
  const document = {
    body: { appendChild() {} },
    documentElement: {
      appendChild(frame) {
        frames.push(frame);
        setTimeout(() => frame.fire("load"), 0);
      }
    },
    createElement: createElement
  };
  const context = vm.createContext({
    chrome: {
      runtime: {
        getURL: (path) => `chrome-extension://maya/${path}`,
        onMessage: { addListener() {} }
      }
    },
    document: {
      ...document,
      createElement(tagName) {
        return tagName === "button" ? aiBubble : createElement(tagName);
      }
    },
    window: { addEventListener() {}, removeEventListener() {} },
    setTimeout
  });

  vm.runInContext(source, context);
  return { context, frames, aiBubble };
}

test("Chrome AI can wait for one newly opened Maya sidebar to load", async () => {
  const { context, frames, aiBubble } = loadFloatingBubble();
  const openSidebar = context.openMayaPageHelperSidebar;

  assert.equal(typeof openSidebar, "function");
  const firstOpen = openSidebar();
  const secondOpen = openSidebar();

  assert.equal(frames.length, 1);
  assert.equal(aiBubble.style.display, "none");
  await Promise.all([firstOpen, secondOpen]);
});
