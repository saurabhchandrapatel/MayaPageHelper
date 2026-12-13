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

test("summary prompt requests a concise, complete, source-faithful result", () => {
  const prompt = utils.buildPrompt("summarize", "The source text.");
  assert.match(prompt, /1-3 complete sentences/);
  assert.match(prompt, /preserve important technical distinctions/);
  assert.match(prompt, /do not repeat it verbatim/);
  assert.match(prompt, /end with an ellipsis/);
  assert.match(prompt, /The source text\./);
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

test("Ollama endpoint defaults and normalization reject unsafe URL components", () => {
  assert.equal(utils.normalizeOllamaBaseUrl(""), "http://localhost:11434");
  assert.equal(utils.normalizeOllamaBaseUrl("localhost:11434/"), "http://localhost:11434");
  assert.equal(utils.normalizeOllamaBaseUrl("https://ollama.example/api/"), "https://ollama.example/api");
  assert.throws(() => utils.normalizeOllamaBaseUrl("ftp://ollama.example"), /HTTP\(S\)/);
  assert.throws(() => utils.normalizeOllamaBaseUrl("http://user:pass@localhost:11434"), /credentials/);
  assert.throws(() => utils.normalizeOllamaBaseUrl("http://localhost:11434?token=secret"), /query parameters/);
});

test("Ollama model discovery returns unique installed model names", async () => {
  let requestedUrl;
  const models = await utils.fetchOllamaModels("http://localhost:11434/", async (url) => {
    requestedUrl = url;
    return {
      ok: true,
      json: async () => ({
        models: [{ name: "llama3.2" }, { name: "qwen2.5:7b" }, { name: "llama3.2" }, {}]
      })
    };
  });

  assert.equal(requestedUrl, "http://localhost:11434/api/tags");
  assert.deepEqual(models, ["llama3.2", "qwen2.5:7b"]);
});

test("Ollama model discovery reports HTTP and malformed response errors", async () => {
  await assert.rejects(
    utils.fetchOllamaModels("", async () => ({
      ok: false,
      status: 503,
      statusText: "Unavailable",
      text: async () => "service offline"
    })),
    /503 Unavailable/
  );
  await assert.rejects(
    utils.fetchOllamaModels("", async () => ({ ok: true, json: async () => ({}) })),
    /invalid model list/
  );
});

test("Ollama 403 errors explain local origin and remote access troubleshooting", () => {
  const localError = utils.formatOllamaHttpError(
    403,
    "Forbidden",
    '{"error":"origin denied"}',
    "chrome-extension://exampleid"
  );
  assert.match(localError, /origin denied/);
  assert.match(localError, /OLLAMA_ORIGINS/);
  assert.match(localError, /chrome-extension:\/\/exampleid/);
  assert.match(localError, /Do not allow all origins/);

  const remoteError = utils.formatOllamaHttpError(
    403,
    "Forbidden",
    ""
  );
  assert.match(remoteError, /For remote endpoints, check access policy/);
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
