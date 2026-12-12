import test from "node:test";
import assert from "node:assert/strict";
await import("../ai-utils.js");
const utils = globalThis.MayaAIUtils;

test("cache keys include provider and full prompt content", () => {
  const first = utils.makeCacheKey("openai", "shared prefix one");
  const second = utils.makeCacheKey("openai", "shared prefix two");
  assert.notEqual(first, second);
  assert.notEqual(utils.makeCacheKey("openai", "prompt"), utils.makeCacheKey("gemini", "prompt"));
});

test("all implemented actions build non-empty prompts", () => {
  const actions = ["summarize", "quiz", "voice", "ask", "suggest_questions", "paraphrase", "explain", "highlight"];
  for (const action of actions) {
    const prompt = utils.buildPrompt(action, "Example source text");
    assert.match(prompt, /Example source text/);
  }
});

test("unknown provider is normalized to Gemini", () => {
  assert.equal(utils.normalizeProvider("unknown"), "gemini");
  assert.equal(utils.normalizeProvider("ollama"), "ollama");
});

test("suggestion parser accepts JSON and rejects unsafe lengths", () => {
  assert.deepEqual(
    utils.parseSuggestions('[\"A useful reply\",\"Another reply\"]'),
    ["A useful reply", "Another reply"]
  );
  const tooLong = "x".repeat(141);
  assert.deepEqual(utils.sanitizeSuggestions([tooLong, "", "valid"]), ["valid"]);
});

test("fallback suggestion parser handles newline and list formats", () => {
  assert.deepEqual(
    utils.parseSuggestions("- Ask a question\n* Explain this\n1) Give an example"),
    ["Ask a question", "Explain this", "Give an example"]
  );
});

test("HTML escaping prevents markup injection", () => {
  assert.equal(
    utils.escapeHTML(`<img src=x onerror="alert(1)">`),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"
  );
});
