import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const contentSource = await readFile(new URL("../content.js", import.meta.url), "utf8");

test("consent dialog restores pointer events inside the disabled overlay root", () => {
  const dialogRule = contentSource.match(/\.ou-consent-dialog\s*\{([^}]*)\}/);
  assert.ok(dialogRule, "consent dialog styles should exist");
  assert.match(dialogRule[1], /pointer-events\s*:\s*auto/);
});
