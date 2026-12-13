# Privacy Policy for Maya Page Helper

**Last updated:** December 13, 2026

Maya Page Helper is a Chrome extension maintained by Saurabh Chandra Patel. This policy explains what the extension processes and when information is sent to an AI service.

## Information processed

- **Selected text and page text:** The content script observes the current selection locally to position the floating toolbar. It reads the selected text when you choose a text action. For page chat, it reads up to 10,000 characters of page text or the selected text when you review or request that context. This text is not sent merely because you visit a page or open the chat.
- **Questions and prompts:** The question and relevant source text are combined into a prompt when you request an AI response.
- **Settings and credentials:** Provider choice, model settings, endpoint settings, consent preferences, and API keys are stored in Chrome extension local storage. API credentials are included in requests to the configured provider when that provider requires them.
- **Temporary response cache:** Successful AI responses may be kept in the extension service worker's memory for up to five minutes to avoid repeating an identical request. This cache is not written to persistent storage.

Before the first AI request to a provider or endpoint, the extension displays a notice describing what text will be processed and whether the destination is local or remote. You must select **Continue** to allow the request. The choice is remembered for that provider and endpoint host; selecting another provider or endpoint host prompts again. You can reset saved choices from the extension's settings page.

## How information is used and shared

When you request an AI action, the prompt and relevant text are sent to the provider or endpoint you selected:

- **OpenAI or Google Gemini:** Requests are sent to the selected provider's cloud API. The provider receives the prompt and, where required, the API key used to authenticate the request. See [OpenAI's Privacy Policy](https://openai.com/policies/privacy-policy) and [Google's Privacy Policy](https://policies.google.com/privacy).
- **Ollama or a custom endpoint:** Requests are sent to the base URL you configured. The endpoint may be local or remote; its operator receives the prompt and any configured authorization credential.
- **Chrome built-in AI (Gemini Nano):** Prompts are processed using Chrome's on-device Prompt API on supported devices. Chrome may download the model before first use. Maya Page Helper does not send these prompts to a Maya-operated server.

The extension does not operate a backend service, analytics, advertising, or tracking. The extension's developer does not receive or store your prompts, source text, or generated responses. The extension cannot control how an AI provider or custom endpoint processes or retains data after receiving a request; review that service's policies before using it.

## Storage and deletion

Settings and credentials remain in Chrome extension local storage until you change or remove them. You can clear them using Chrome's extension settings or by removing the extension. The temporary response cache expires after five minutes and remains only in service-worker memory.

## Contact

For privacy questions, contact **vsaurabhaec+chrome@gmail.com** or open an issue in the [Maya Page Helper repository](https://github.com/saurabhchandrapatel/MayaPageHelper).
