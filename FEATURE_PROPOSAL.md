# Feature Proposal: Source-Aware Page Chat

**Status:** MVP implemented
**Version:** 1.0
**Last updated:** 2026-12-12

## 1. Summary

Let users choose whether Maya Page Helper answers from their selected text or the current page, preview the context before sending it, and see short source excerpts alongside answers. This should make page chat more relevant and easier to trust while giving users clearer control over what leaves their browser.

## 2. Stakeholders

- **Primary user:** A person reading a webpage who wants help understanding or reviewing its content.
- **Product owner:** Project maintainer; prioritizes the feature and decides release readiness.
- **Engineering and design:** Implement context selection, preview, response evidence, and usability checks.

## 3. Background and problem

The extension already supports selected-text actions and page-based chat. Page chat currently gathers page text automatically, which can include material unrelated to a user's question. Users have little visibility into what context is sent, and answers do not show which page passages informed them.

This proposal builds on the existing local-first settings and browser extension flow. It does not assume that generated answers are always correct; evidence excerpts give users a way to compare answers with the text they supplied.

## 4. Objective and success measures

**Objective:** Enable readers to choose and inspect the page context used for an answer, resulting in more relevant and verifiable help.

Proposed validation targets for a small usability test:

- At least 8 of 10 participants can select a context mode and submit a question without assistance.
- At least 8 of 10 participants can identify the source excerpt used for a displayed answer.
- Participants report that context selection makes it clearer what information is shared.

These are proposed usability targets, not measured baselines. Do not add analytics or transmit usage telemetry for this feature.

## 5. Target users and value

**Primary segment:** People reading long, dense, or unfamiliar webpages who want to ask focused questions without copying text into another app.

**User job:** “Help me understand this part of the page, and let me check where your answer came from.”

**Expected value:**

- Less irrelevant context in prompts and more focused answers.
- Clearer control over whether selected text or page text is used.
- Easier fact-checking through short source excerpts.
- Better privacy understanding through a context preview before sending.

## 6. Proposed experience

1. The chat composer shows a compact context control: **Selected text** or **This page**.
2. The current mode is visible before a question is sent. The selected-text option remains available so users can select page text without reopening chat; if there is no selection when they review or send, the UI explains what to do.
3. A **Review context** action opens a small preview of the text that will be sent, with a clear way to cancel or return to the chat.
4. The user submits a question. The AI receives only the chosen context and the question.
5. The answer includes up to three short source excerpts from that context, displayed clearly beneath the answer.
6. If the answer has no useful supporting excerpt, the UI says that the answer could not be grounded in the provided text rather than presenting a fabricated citation.

Keep controls quiet and compact: no modal unless the user chooses to review context, no automatic page-wide highlighting, and no distracting badges or animations.

## 7. Scope, constraints, and edge cases

### MVP scope

- Context modes for selected text and current page.
- Context preview and cancel path before sending.
- Source excerpts drawn only from the actual context sent and verified as exact text matches before display.
- Clear empty, loading, and error states.
- Reuse existing provider settings and local storage behavior.

### Out of scope

- Persistent chat history, cloud sync, or analytics.
- Automatic crawling of linked pages or hidden page content.
- Claims that excerpts prove the answer is correct.
- Editing or submitting content on the user's behalf.

### Edge cases to handle

1. **No selection:** Disable selected-text mode and explain how to select text.
2. **Selection changes while chat is open:** Refresh the preview when requested; do not silently change the context already being sent.
3. **Very long pages or selections:** Apply a visible context limit and indicate when text is truncated.
4. **Unreadable or restricted pages:** Explain that the page cannot be read and suggest using a regular webpage.
5. **No supporting passage:** Show the answer without a source claim and state that no excerpt could be matched.
6. **Provider/API failure:** Keep the question and context preview available for retry; surface the provider error without implying success.
7. **Sensitive content:** Make the preview an explicit checkpoint; do not store the submitted page text after the request.

### Assumptions to validate

- Users want more control than automatic full-page context provides.
- Short excerpts are enough to help users verify answers.
- A preview can communicate context sharing without adding too much friction.

Validate these assumptions with usability sessions before implementation. If users find the preview disruptive, keep it opt-in but preserve the visible context-mode control.

## 8. Release approach

- **Discovery:** Test a clickable mockup with readers using short and long pages.
- **MVP:** Context mode, preview, and verified source excerpts are implemented. Context is only sent when the user asks a question; suggestions shown on open are static.
- **Review:** Test with representative sites and verify excerpts are taken from the submitted text. Check privacy behavior and failure states.
- **Release:** Enable by default only after the usability targets are met and no source excerpt is fabricated or mismatched.
- **Rollback:** Disable the feature if context selection sends the wrong text, sensitive page content is retained unexpectedly, or source excerpts cannot be traced to supplied context.
