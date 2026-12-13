const chatContainer = document.getElementById("chatContainer");
const sendBtn = document.getElementById("sendBtn");
const userInput = document.getElementById("userInput");
const closeBtn = document.getElementById("closeBtn");
const settingsBtn = document.getElementById("settingsBtn");
const pageContextBtn = document.getElementById("pageContextBtn");
const selectionContextBtn = document.getElementById("selectionContextBtn");
const reviewContextBtn = document.getElementById("reviewContextBtn");
const contextStatus = document.getElementById("contextStatus");
const contextPreview = document.getElementById("contextPreview");
const contextPreviewTitle = document.getElementById("contextPreviewTitle");
const contextPreviewCount = document.getElementById("contextPreviewCount");
const contextPreviewText = document.getElementById("contextPreviewText");
const contextTruncationNotice = document.getElementById("contextTruncationNotice");
const cancelContextPreview = document.getElementById("cancelContextPreview");
const useContextPreview = document.getElementById("useContextPreview");
const dataUseConsentDialog = document.getElementById("dataUseConsentDialog");
const dataUseConsentMessage = document.getElementById("dataUseConsentMessage");
const cancelDataUseConsent = document.getElementById("cancelDataUseConsent");
const acceptDataUseConsent = document.getElementById("acceptDataUseConsent");
let contextMode = "page";
let contextSnapshot = null;
let pendingRetry = null;
let pendingRetryButton = null;
let selectedProvider = "gemini";
let chromeAISessionPromise = null;
let chromeAIQueue = Promise.resolve();
let consentDialogSettlement = null;
let requestInProgress = false;

chrome.storage.local.get(["provider"], ({ provider }) => {
  selectedProvider = MayaAIUtils.normalizeProvider(provider);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.provider) {
    selectedProvider = MayaAIUtils.normalizeProvider(changes.provider.newValue);
  }
});

cancelDataUseConsent.addEventListener("click", () => settleDataUseConsent(false));
acceptDataUseConsent.addEventListener("click", () => settleDataUseConsent(true));
dataUseConsentDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  settleDataUseConsent(false);
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type !== "RUN_CHROME_AI_PROMPT" ||
      sender.id !== chrome.runtime.id) return;
  if (typeof request.prompt !== "string" || !request.prompt.trim()) {
    sendResponse({ error: "No prompt was provided to Chrome's on-device AI." });
    return;
  }

  getLocalSettings(["provider"]).then(({ provider }) => {
    if (MayaAIUtils.normalizeProvider(provider) !== "chrome") {
      throw new Error("Chrome's on-device AI is no longer the selected provider.");
    }

    const task = chromeAIQueue.then(async () => {
      const activeSessionPromise = chromeAISessionPromise || getChromeAISession();
      const state = await activeSessionPromise;
      if (state.error) {
        if (chromeAISessionPromise === activeSessionPromise) chromeAISessionPromise = null;
        throw state.error;
      }

      try {
        return await state.session.prompt(request.prompt);
      } finally {
        try {
          state.session.destroy();
        } finally {
          if (chromeAISessionPromise === activeSessionPromise) chromeAISessionPromise = null;
        }
      }
    });
    chromeAIQueue = task.then(() => undefined, () => undefined);
    return task;
  }).then(
    (result) => sendResponse({ result }),
    (error) => sendResponse({ error: error.message })
  );
  return true;
});

// Close sidebar functionality
closeBtn.addEventListener("click", () => {
  parent.postMessage({ type: "CLOSE_SIDEBAR" }, "*");
  chrome.runtime.sendMessage({ type: "CLOSE_SIDEBAR" });
});

window.addEventListener("message", (event) => {
  if (event.data.type === "CLOSE_SIDEBAR") window.close();
});

// Settings button functionality
settingsBtn.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

pageContextBtn.addEventListener("click", () => setContextMode("page"));
selectionContextBtn.addEventListener("click", () => setContextMode("selection"));
reviewContextBtn.addEventListener("click", reviewCurrentContext);
cancelContextPreview.addEventListener("click", () => closeContextPreview(true));
useContextPreview.addEventListener("click", () => closeContextPreview(false));

function setContextMode(mode) {
  clearPendingRetry();
  contextPreviewRequest++;
  contextMode = mode;
  contextSnapshot = null;
  contextPreview.hidden = true;
  contextPreviewText.textContent = "";
  contextPreviewCount.textContent = "";
  contextTruncationNotice.hidden = true;
  useContextPreview.disabled = true;
  reviewContextBtn.textContent = "Review text";
  reviewContextBtn.setAttribute("aria-expanded", "false");
  pageContextBtn.classList.toggle("is-active", mode === "page");
  selectionContextBtn.classList.toggle("is-active", mode === "selection");
  pageContextBtn.setAttribute("aria-pressed", String(mode === "page"));
  selectionContextBtn.setAttribute("aria-pressed", String(mode === "selection"));
  contextStatus.textContent = mode === "page"
    ? "Only text from this page will be used."
    : "Only your selected text will be used.";
}

function closeContextPreview(cancel) {
  contextPreviewRequest++;
  if (cancel) {
    contextSnapshot = null;
    clearPendingRetry();
    contextPreviewText.textContent = "";
    contextPreviewCount.textContent = "";
    contextTruncationNotice.hidden = true;
    contextStatus.textContent = contextMode === "page"
      ? "Only text from this page will be used."
      : "Only your selected text will be used.";
  } else if (contextSnapshot) {
    contextStatus.textContent = "Reviewed text is ready for your next question.";
  }
  contextPreview.hidden = true;
  reviewContextBtn.textContent = "Review text";
  reviewContextBtn.setAttribute("aria-expanded", "false");
  useContextPreview.disabled = true;
}

function clearPendingRetry() {
  pendingRetry = null;
  pendingRetryButton?.remove();
  pendingRetryButton = null;
}

// Send message functionality
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Auto-resize textarea as user types
userInput.addEventListener('input', function() {
  this.style.height = 'auto';
  this.style.height = (this.scrollHeight) + 'px';
  if (this.scrollHeight > 100) {
    this.style.overflowY = 'auto';
  } else {
    this.style.overflowY = 'hidden';
  }
});


function appendMessage(text, sender) {
  const div = document.createElement("div");
  div.className = `message ${sender}`;
  div.textContent = text;
  chatContainer.appendChild(div);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function appendGroundedResponse(result) {
  if (!result || typeof result !== "object" || typeof result.answer !== "string") {
    appendMessage(typeof result === "string" ? result : "No response from AI.", "bot");
    return;
  }

  const message = document.createElement("div");
  message.className = "message bot";
  const answer = document.createElement("p");
  answer.textContent = result.answer;
  message.appendChild(answer);

  if (Array.isArray(result.sources) && result.sources.length > 0) {
    const heading = document.createElement("strong");
    heading.className = "source-heading";
    heading.textContent = "From the provided text";
    message.appendChild(heading);
    result.sources.forEach((source) => {
      if (typeof source !== "string") return;
      const quote = document.createElement("blockquote");
      quote.className = "source-quote";
      quote.textContent = `“${source}”`;
      message.appendChild(quote);
    });
  } else {
    const note = document.createElement("p");
    note.className = "source-note";
    note.textContent = "This answer could not be grounded in the provided text: no matching excerpt was found.";
    message.appendChild(note);
  }

  chatContainer.appendChild(message);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function showRetryableError(error, question, snapshot) {
  const message = document.createElement("div");
  message.className = "message bot";
  const explanation = document.createElement("p");
  explanation.textContent = error;
  const retryButton = document.createElement("button");
  retryButton.className = "retry-button";
  retryButton.type = "button";
  retryButton.textContent = "Retry";
  retryButton.addEventListener("click", () => {
    if (!pendingRetry) return;
    const retry = pendingRetry;
    clearPendingRetry();
    askAboutPage(retry.question, retry.snapshot);
  });
  message.append(explanation, retryButton);
  chatContainer.appendChild(message);
  chatContainer.scrollTop = chatContainer.scrollHeight;

  pendingRetry = { question, snapshot };
  pendingRetryButton = retryButton;
  contextSnapshot = snapshot;
  contextPreview.hidden = false;
  contextPreviewTitle.textContent = snapshot.mode === "page" ? "Page text" : "Selected text";
  contextPreviewCount.textContent = `${snapshot.text.length.toLocaleString()} characters`;
  contextPreviewText.textContent = snapshot.text;
  contextTruncationNotice.hidden = !snapshot.truncated;
  reviewContextBtn.textContent = "Hide preview";
  reviewContextBtn.setAttribute("aria-expanded", "true");
  useContextPreview.disabled = false;
  contextStatus.textContent = "Request failed. Reviewed text is available for retry or cancel.";
}

let typingIndicator;

function showTyping() {
  sendBtn.disabled = true;
  typingIndicator = document.createElement("div");
  typingIndicator.className = "message bot typing";
  typingIndicator.innerHTML = "🤖 Thinking...";
  chatContainer.appendChild(typingIndicator);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function hideTyping() {
  if (typingIndicator) typingIndicator.remove();
  typingIndicator = null;
  sendBtn.disabled = false;
}

function getLocalSettings(keys) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(keys, (settings) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(settings);
    });
  });
}

function saveDataUseConsent(provider, identity) {
  return getLocalSettings(["dataUseConsents"]).then((settings) => {
    const consents = settings.dataUseConsents && typeof settings.dataUseConsents === "object" &&
      !Array.isArray(settings.dataUseConsents)
      ? settings.dataUseConsents
      : {};
    consents[provider] = identity;
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ dataUseConsents: consents }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve();
      });
    });
  });
}

function showDataUseConsent(consent) {
  dataUseConsentMessage.textContent = consent.disclosure;
  return new Promise((resolve, reject) => {
    consentDialogSettlement = { provider: consent.provider, identity: consent.consentIdentity, resolve, reject };
    try {
      dataUseConsentDialog.showModal();
      cancelDataUseConsent.focus();
    } catch (error) {
      consentDialogSettlement = null;
      reject(error);
    }
  });
}

function settleDataUseConsent(accepted) {
  if (!consentDialogSettlement) return;
  const { provider, identity, resolve, reject } = consentDialogSettlement;
  consentDialogSettlement = null;
  if (dataUseConsentDialog.open) dataUseConsentDialog.close();
  if (!accepted) {
    resolve(false);
    return;
  }
  if (provider === "chrome") getChromeAISession();
  saveDataUseConsent(provider, identity).then(
    () => resolve(true),
    reject
  );
}

async function ensureDataUseConsent() {
  const settings = await getLocalSettings(["provider", "baseUrl", "dataUseConsents"]);
  const provider = MayaAIUtils.normalizeProvider(settings.provider);
  selectedProvider = provider;
  const identity = MayaAIUtils.getDataUseConsentIdentity(provider, settings.baseUrl);
  if (settings.dataUseConsents?.[provider] === identity) return true;
  return showDataUseConsent({
    provider,
    consentIdentity: identity,
    disclosure: MayaAIUtils.buildDataUseDisclosure(provider, settings.baseUrl)
  });
}

function getChromeAISession() {
  if (!chromeAISessionPromise) {
    chromeAISessionPromise = createChromeAISession().then(
      (session) => ({ session }),
      (error) => ({ error })
    );
  }
  return chromeAISessionPromise;
}

async function createChromeAISession() {
  const languageModel = globalThis.LanguageModel;
  if (!languageModel || typeof languageModel.availability !== "function" ||
      typeof languageModel.create !== "function") {
    throw new Error("Chrome's Prompt API isn't available here. Use Chrome 138+ on a supported desktop device.");
  }

  const availability = await languageModel.availability();
  if (availability === "unavailable") {
    throw new Error("Gemini Nano isn't available on this Chrome/device configuration. Check Chrome's on-device AI requirements.");
  }
  if (availability === "downloadable" || availability === "downloading") {
    contextStatus.textContent = "Chrome is preparing its on-device AI model. The first download may take a while.";
  }

  return languageModel.create({
    monitor(monitor) {
      monitor.addEventListener("downloadprogress", (event) => {
        const progress = Math.round(event.loaded * 100);
        contextStatus.textContent = `Downloading Chrome's on-device model: ${progress}%`;
      });
    }
  });
}

function discardChromeAISession() {
  const sessionPromise = chromeAISessionPromise;
  chromeAISessionPromise = null;
  if (!sessionPromise) return;
  sessionPromise.then((state) => state.session?.destroy());
}

function sendMessage() {
  const text = userInput.value.trim();
  if (!text) return;

  appendMessage(text, "user");
  userInput.value = "";
  userInput.style.height = 'auto'; // Reset height

  // Decide action: "ask" for page Q&A or "default" for generic
  askAboutPage(text);
}
 
// Add attachment functionality
const attachmentBtns = document.querySelectorAll('.attachment-btn');
attachmentBtns.forEach(btn => {
  btn.addEventListener('click', function() {
    // Placeholder for attachment functionality
    const type = this.getAttribute('aria-label') || this.getAttribute('title');

    console.log(`${type} clicked`);
    
    if (type === "Add emoji") {
      // Simple emoji picker example
      const emojis = ["😊", "👍", "🎉", "🤔", "👋", "❤️", "🙏", "👏"];
      const emojiPicker = document.createElement("div");
      emojiPicker.className = "emoji-picker";
      emojiPicker.style.position = "absolute";
      emojiPicker.style.bottom = "80px";
      emojiPicker.style.left = "20px";
      emojiPicker.style.background = "white";
      emojiPicker.style.padding = "10px";
      emojiPicker.style.borderRadius = "8px";
      emojiPicker.style.boxShadow = "0 2px 10px rgba(0,0,0,0.1)";
      emojiPicker.style.display = "flex";
      emojiPicker.style.flexWrap = "wrap";
      emojiPicker.style.gap = "5px";
      emojiPicker.style.zIndex = "100";
      
      emojis.forEach(emoji => {
        const emojiBtn = document.createElement("button");
        emojiBtn.textContent = emoji;
        emojiBtn.style.background = "none";
        emojiBtn.style.border = "none";
        emojiBtn.style.fontSize = "20px";
        emojiBtn.style.cursor = "pointer";
        emojiBtn.style.padding = "5px";
        emojiBtn.style.borderRadius = "4px";
        emojiBtn.style.transition = "background 0.2s";
        
        emojiBtn.addEventListener("mouseover", () => {
          emojiBtn.style.background = "#f0f0f0";
        });
        
        emojiBtn.addEventListener("mouseout", () => {
          emojiBtn.style.background = "none";
        });
        
        emojiBtn.addEventListener("click", () => {
          userInput.value += emoji;
          emojiPicker.remove();
        });
        
        emojiPicker.appendChild(emojiBtn);
      });
      
      document.body.appendChild(emojiPicker);
      
      // Close emoji picker when clicking outside
      document.addEventListener("click", function closeEmojiPicker(e) {
        if (!emojiPicker.contains(e.target) && e.target !== btn) {
          emojiPicker.remove();
          document.removeEventListener("click", closeEmojiPicker);
        }
      });
    }

    // Future: handle other attachment types (files, images, etc.) and agents tools
  });
});

function sendTabMessage(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { type: "GET_PAGE_CONTEXT" }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(response || {});
    });
  });
}

async function getActivePageContext() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error("No active page is available.");

  try {
    return await sendTabMessage(tab.id);
  } catch (_) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });
      return await sendTabMessage(tab.id);
    } catch (error) {
      throw new Error("This page doesn't allow Maya Page Helper to read its text. Try a regular webpage.");
    }
  }
}

async function loadContextSnapshot() {
  const page = await getActivePageContext();
  return MayaAIUtils.createContextSnapshot(page, contextMode);
}

let contextPreviewRequest = 0;

async function reviewCurrentContext() {
  if (requestInProgress) return;
  if (!contextPreview.hidden) {
    closeContextPreview(false);
    return;
  }

  try {
    if (!(await ensureDataUseConsent())) {
      contextStatus.textContent = "Canceled. Page text was not read or sent.";
      return;
    }
  } catch (error) {
    contextStatus.textContent = error.message;
    return;
  }

  const requestId = ++contextPreviewRequest;
  contextPreview.hidden = false;
  contextPreviewText.textContent = "Reading page text…";
  contextPreviewTitle.textContent = contextMode === "page" ? "Page text" : "Selected text";
  contextPreviewCount.textContent = "";
  contextTruncationNotice.hidden = true;
  useContextPreview.disabled = true;
  reviewContextBtn.textContent = "Hide preview";
  reviewContextBtn.setAttribute("aria-expanded", "true");

  try {
    const snapshot = await loadContextSnapshot();
    if (requestId !== contextPreviewRequest) return;
    contextSnapshot = snapshot;
    contextPreviewText.textContent = snapshot.text;
    contextPreviewCount.textContent = `${snapshot.text.length.toLocaleString()} characters`;
    contextTruncationNotice.hidden = !snapshot.truncated;
    useContextPreview.disabled = false;
    contextStatus.textContent = "Review the exact text that will be sent with your next question.";
  } catch (error) {
    if (requestId !== contextPreviewRequest) return;
    contextSnapshot = null;
    contextPreviewText.textContent = error.message;
    useContextPreview.disabled = true;
    contextStatus.textContent = "Context preview unavailable.";
  }
}

async function askAboutPage(question, retrySnapshot = null) {
  if (requestInProgress) return;
  requestInProgress = true;
  if (typingIndicator) hideTyping();
  let chromeSessionWarmup = null;

  try {
    if (!(await ensureDataUseConsent())) {
      requestInProgress = false;
      appendMessage("Request canceled. No text was sent.", "bot");
      return;
    }
    chromeSessionWarmup = selectedProvider === "chrome" ? getChromeAISession() : null;
    showTyping();

    const reviewedSnapshot = retrySnapshot ||
      (contextSnapshot && contextSnapshot.mode === contextMode ? contextSnapshot : null);
    clearPendingRetry();
    contextPreviewRequest++;
    contextSnapshot = null;
    contextPreview.hidden = true;
    reviewContextBtn.textContent = "Review text";
    reviewContextBtn.setAttribute("aria-expanded", "false");
    contextPreviewText.textContent = "";
    contextPreviewCount.textContent = "";
    contextTruncationNotice.hidden = true;
    useContextPreview.disabled = true;

    const snapshot = reviewedSnapshot
      ? reviewedSnapshot
      : await loadContextSnapshot();
    contextStatus.textContent = contextMode === "page"
      ? "Only text from this page will be used."
      : "Only your selected text will be used.";

    chrome.runtime.sendMessage({
      type: "RUN_AI_ACTION",
      action: "ask_with_sources",
      text: question,
      context: snapshot.text
    }, (response) => {
      const runtimeError = chrome.runtime.lastError;
      hideTyping();
      if (runtimeError) {
        requestInProgress = false;
        showRetryableError(`❌ ${runtimeError.message}`, question, snapshot);
        return;
      }
      if (response?.consentRequired) {
        requestInProgress = false;
        if (chromeSessionWarmup) discardChromeAISession();
        showDataUseConsent(response).then((accepted) => {
          if (accepted) askAboutPage(question, snapshot);
          else appendMessage("Request canceled. No text was sent.", "bot");
        }).catch((error) => {
          appendMessage(`❌ ${error.message}`, "bot");
        });
        return;
      }
      requestInProgress = false;
      if (typeof response?.result === "string" && response.result.startsWith("❌")) {
        if (response.result.startsWith("❌ Keep your question")) {
          appendMessage(response.result, "bot");
          userInput.value = question;
          userInput.focus();
          return;
        }
        showRetryableError(response.result, question, snapshot);
        return;
      }
      appendGroundedResponse(response?.result);
    });
  } catch (error) {
    hideTyping();
    requestInProgress = false;
    if (chromeSessionWarmup) discardChromeAISession();
    appendMessage(`❌ ${error.message}`, "bot");
  }
}

// Display quick reply buttons dynamically
function showQuickReplies(options) {
  const container = document.querySelector('.quick-reply-wrapper');
  container.innerHTML = '';
  container.style.display = 'flex';
  options.forEach(option => { 
     
    const btn = document.createElement('button');
    btn.className = 'quick-reply-btn';
    btn.textContent = option;
    btn.addEventListener('click', () => {
      appendMessage(option, 'user');
      document.getElementById("quickReplyContainer").hidden = true;
      askAboutPage(option);
    });
    container.appendChild(btn);
  });

   // 👇 scroll to beginning
  container.scrollTo({ left: 0, behavior: 'smooth' });
}


// const quickWrapper = document.querySelector('.quick-reply-wrapper');
// const scrollLeftBtn = document.getElementById('scrollLeftBtn');
// const scrollRightBtn = document.getElementById('scrollRightBtn');

// scrollLeftBtn.onclick = () => {
//   quickWrapper.scrollBy({ left: -150, behavior: 'smooth' });
// };
// scrollRightBtn.onclick = () => {
//   quickWrapper.scrollBy({ left: 150, behavior: 'smooth' });
// };

window.addEventListener('DOMContentLoaded', () => {
  showQuickReplies([
    "Summarize this text",
    "Explain the main idea",
    "Give me the key points"
  ]);
});
