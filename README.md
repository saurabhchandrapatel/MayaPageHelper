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

## Installation

### From Chrome Web Store
[Link when published]

### Manual Installation
1. Download or clone this repository
2. Open Chrome Extensions (chrome://extensions/)
3. Enable "Developer mode"
4. Click "Load unpacked" and select the extension folder

## License

MIT License - Feel free to modify and distribute

## Contributing

This is an open-source project. Contributions welcome via GitHub issues and pull requests.