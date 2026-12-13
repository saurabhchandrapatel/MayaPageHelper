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

test("grounded prompt requires exact quotes from supplied text", () => {
  const prompt = utils.buildGroundedPrompt("What is the key idea?", "The page says learning takes practice.");
  assert.match(prompt, /exact, contiguous quotes/);
  assert.match(prompt, /sourceText/);
});

test("context snapshots respect the selected mode and truncation state", () => {
  assert.deepEqual(
    utils.createContextSnapshot({
      context: "Entire page",
      selection: "A selected passage",
      selectionTruncated: true
    }, "selection"),
    { mode: "selection", text: "A selected passage", truncated: true }
  );
  assert.throws(
    () => utils.createContextSnapshot({ context: "Page text", selection: "" }, "selection"),
    /Select text on the page/
  );
});

test("grounded response only keeps exact source excerpts", () => {
  const result = utils.parseGroundedResponse(
    JSON.stringify({
      answer: "Practice improves learning.",
      sources: [
        "learning takes practice",
        "practice improves memory",
        "The page says learning takes practice.",
        "learning takes practice"
      ]
    }),
    "The page says learning takes practice."
  );
  assert.deepEqual(result, {
    answer: "Practice improves learning.",
    sources: ["learning takes practice", "The page says learning takes practice."],
    grounded: true
  });
});

test("invalid or unmatched source excerpts are not presented as evidence", () => {
  const result = utils.parseGroundedResponse(
    '{"answer":"A helpful answer","sources":["Invented citation"]}',
    "Actual page text."
  );
  assert.deepEqual(result, {
    answer: "A helpful answer",
    sources: [],
    grounded: false
  });
});

test("grounded responses show no more than three unique exact excerpts", () => {
  const context = "Alpha quote. Beta quote. Gamma quote. Delta quote.";
  const result = utils.parseGroundedResponse(
    JSON.stringify({
      answer: "The text contains four statements.",
      sources: ["Alpha quote.", "Beta quote.", "Gamma quote.", "Delta quote."]
    }),
    context
  );
  assert.deepEqual(result.sources, ["Alpha quote.", "Beta quote.", "Gamma quote."]);
});

test("unknown provider is normalized to Gemini", () => {
  assert.equal(utils.normalizeProvider("unknown"), "gemini");
  assert.equal(utils.normalizeProvider("ollama"), "ollama");
  assert.equal(utils.normalizeProvider("chrome"), "chrome");
});

test("data-use consent identity changes with the configured provider endpoint", () => {
  const first = utils.getDataUseConsentIdentity("custom", "https://user:secret@example.com/v1?token=hidden");
  assert.equal(first, "custom|https://example.com");
  assert.notEqual(first, utils.getDataUseConsentIdentity("custom", "https://other.example"));
  assert.equal(
    utils.getDataUseConsentIdentity("ollama"),
    "ollama|http://localhost:11434"
  );
  assert.equal(utils.getDataUseConsentIdentity("openai"), "openai|");
});

test("provider disclosures distinguish cloud services from local processing", () => {
  assert.match(utils.buildDataUseDisclosure("openai"), /OpenAI's cloud API/);
  assert.match(utils.buildDataUseDisclosure("openai"), /API key/);
  assert.match(utils.buildDataUseDisclosure("chrome"), /on this device/);
  assert.match(
    utils.buildDataUseDisclosure("custom", "https://api.example/v1"),
    /https:\/\/api\.example/
  );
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
