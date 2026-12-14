# Maya Page Helper

An open-source Chrome extension that provides AI-powered text assistance directly on any webpage.

## Features

- 📘 **Smart Summaries** - Summarize selected text
- 🎯 **Interactive Quizzes** - Generate practice questions
- 🔊 **Text-to-Speech** - Listen to content with voice playback
- ✍️ **Paraphrasing** - Rewrite text in simpler terms
- 💡 **Explanations** - Get detailed explanations
- 🔑 **Key Points** - Extract important information
- 💬 **Source-Aware Chat** - Choose page or selected-text context, review it, and see matching source excerpts

## Privacy and Data Use

- Read the [Privacy Policy](https://github.com/saurabhchandrapatel/MayaPageHelper/wiki/Privacy-Policy-for-Maya-Page-Helper) for the full data-handling details.
- The extension does not include analytics or a Maya-operated backend.
- Provider settings and API keys are saved in Chrome extension local storage.
- When you request an AI action, the prompt and the text needed for that action are sent to the provider or endpoint you configured. This may be a cloud service (such as OpenAI or Google Gemini), a custom endpoint, or a local model (such as Ollama or Chrome built-in AI).
- Provider credentials are used to authenticate requests to the configured provider; they do not stay on-device when a remote provider requires them.
- Page text is not sent automatically just because you open a page or the chat. Review the context and provider settings before sending a request.
- **Open source** - Verify the code yourself.

## Setup

1. Install the extension
2. Choose a provider in the popup or settings. Add an API key only when your provider requires one.
3. Select text on a webpage and choose an action, or open chat to ask about reviewed page/selection context.

## Supported AI Providers

- OpenAI (GPT models)
- Google Gemini
- Chrome built-in AI (Gemini Nano, on supported Chrome/device configurations)
- Ollama at a local base URL
- OpenAI-compatible custom endpoints

Selecting a text action with Chrome built-in AI automatically opens the Maya chat panel before running the on-device model.

For Ollama, the settings default to `http://localhost:11434` and `llama3.2`. Use **Refresh models** to choose an installed model; if Ollama is not running or has no models installed, the settings explain what to do and still allow a manual model name.

### Ollama setup and troubleshooting

1. Start Ollama. Maya uses `http://localhost:11434` by default; change the endpoint in settings only if your Ollama server uses another address.
2. In Maya's settings, choose **Ollama**, click **Refresh models**, and select an installed model. If the list cannot load, check that Ollama is running and that the endpoint is correct.
3. If a local Ollama request returns **403 Forbidden**, Ollama may be rejecting the extension's origin. Open `chrome://extensions`, find Maya Page Helper, and copy its extension ID. In PowerShell, allow that exact origin while preserving any existing `OLLAMA_ORIGINS` entries:

   ```powershell
   $origin = "chrome-extension://<extension-id>"
   $current = [Environment]::GetEnvironmentVariable("OLLAMA_ORIGINS", "User")
   if ([string]::IsNullOrWhiteSpace($current)) {
     $updated = $origin
   } elseif (($current -split '\s*,\s*') -contains $origin) {
     $updated = $current
   } else {
     $updated = "$current,$origin"
   }
   [Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", $updated, "User")
   ```

   Replace `<extension-id>` with the ID copied from Chrome (without angle brackets), then fully quit and restart Ollama so it reads the setting. Do not use `*` to allow every origin.

For a remote Ollama endpoint, check that server's access policy and authentication requirements instead. The Ollama provider does not send an API key.

## Installation

### From Chrome Web Store
[Install Maya Page Helper from the Chrome Web Store](https://chromewebstore.google.com/detail/maya-page-helper/mmkpldnbhfkhpgleoomegnookmkpdhda)

### Manual Installation
1. Download or clone this repository
2. Open Chrome Extensions (chrome://extensions/)
3. Enable "Developer mode"
4. Click "Load unpacked" and select the extension folder

## License

MIT License - Feel free to modify and distribute

## Contributing

This is an open-source project. Contributions welcome via GitHub issues and pull requests.