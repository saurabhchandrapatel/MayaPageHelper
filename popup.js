document.addEventListener("DOMContentLoaded", () => {
  // Get references to UI elements
  const aiProvider = document.getElementById("aiProvider");
  const apiKey = document.getElementById("apiKey");
  const summaryCheckbox = document.getElementById("summary");
  const quizCheckbox = document.getElementById("quiz");
  const voiceCheckbox = document.getElementById("voice");
  const baseUrlInput = document.getElementById("baseUrl");
  const modelInput = document.getElementById("model");
  const modelLabel = document.querySelector('label[for="model"]');
  const ollamaModelPicker = MayaOllamaModelPicker.attach({
    providerInput: aiProvider,
    baseUrlInput,
    modelInput,
    modelLabel,
    picker: document.getElementById("ollamaModelPicker"),
    modelSelect: document.getElementById("ollamaModelSelect"),
    refreshButton: document.getElementById("refreshOllamaModels"),
    status: document.getElementById("ollamaModelStatus")
  });
  const baseUrlSection = baseUrlInput.closest(".section");
  const apiKeySection = apiKey.closest(".section");
  const modelSection = modelInput.closest(".section");
  const providerNote = document.getElementById("providerNote");

  function updateProviderFields() {
    const provider = aiProvider.value;
    const needsKey = provider === "openai" || provider === "gemini" || provider === "custom";
    const needsEndpoint = provider === "ollama" || provider === "custom";
    const usesChromeAI = provider === "chrome";
    apiKeySection.hidden = !needsKey;
    baseUrlSection.hidden = !needsEndpoint;
    modelSection.hidden = usesChromeAI;
    providerNote.hidden = !usesChromeAI;
    providerNote.textContent = usesChromeAI
      ? "Runs Gemini Nano on-device in supported Chrome 138+ desktop builds. No API key; Chrome may download the model on first use."
      : "";
    ollamaModelPicker.syncProvider();
  }

  aiProvider.addEventListener("change", updateProviderFields);
  const saveBtn = document.getElementById("saveConfig");
  const saveStatus = document.getElementById("saveStatus");
  const openOptionsBtn = document.getElementById("openOptions");
  let draftSaveTimer = null;

  function saveDraft(onSaved) {
    clearTimeout(draftSaveTimer);
    draftSaveTimer = null;
    chrome.storage.local.set({
      provider: aiProvider.value,
      apiKey: apiKey.value,
      features: {
        summary: summaryCheckbox.checked,
        quiz: quizCheckbox.checked,
        voice: voiceCheckbox.checked
      },
      baseUrl: baseUrlInput.value.trim(),
      model: modelInput.value.trim()
    }, () => {
      if (chrome.runtime.lastError) {
        saveStatus.textContent = `Could not save draft: ${chrome.runtime.lastError.message}`;
        saveStatus.style.color = "#a85d08";
        return;
      }
      if (onSaved) onSaved();
    });
  }

  function scheduleDraftSave() {
    clearTimeout(draftSaveTimer);
    draftSaveTimer = setTimeout(saveDraft, 250);
  }

  [aiProvider, apiKey, baseUrlInput, modelInput, summaryCheckbox, quizCheckbox, voiceCheckbox]
    .forEach((input) => {
      input.addEventListener("input", scheduleDraftSave);
      input.addEventListener("change", scheduleDraftSave);
      input.addEventListener("blur", saveDraft);
    });

  openOptionsBtn.addEventListener("click", () => {
    saveDraft(() => {
      chrome.runtime.openOptionsPage(() => {
        if (chrome.runtime.lastError) {
          saveStatus.textContent = `Could not open full settings: ${chrome.runtime.lastError.message}`;
          saveStatus.style.color = "#a85d08";
        }
      });
    });
  });

  // Load saved configuration
  chrome.storage.local.get(
    ["provider", "apiKey", "features", "baseUrl", "model"],
    ({ provider, apiKey: key, features, baseUrl, model }) => {
      if (provider) aiProvider.value = provider;
      if (key) apiKey.value = key;
      if (baseUrl) baseUrlInput.value = baseUrl;
      if (model) modelInput.value = model;
      if (features) {
        summaryCheckbox.checked = features.summary || false;
        quizCheckbox.checked = features.quiz || false;
        voiceCheckbox.checked = features.voice || false;
      } else {
        summaryCheckbox.checked = true;
        quizCheckbox.checked = true;
        voiceCheckbox.checked = true;
      }
      updateProviderFields();
    }
  );

  // Save configuration on button click
  saveBtn.addEventListener("click", () => {
    clearTimeout(draftSaveTimer);
    draftSaveTimer = null;
    const provider = aiProvider.value;
    const key = apiKey.value;
    const features = {
      summary: summaryCheckbox.checked,
      quiz: quizCheckbox.checked,
      voice: voiceCheckbox.checked
    };
    let baseUrl = baseUrlInput.value.trim();
    let model = modelInput.value.trim();

    // Validate API key
    if ((provider === "openai" || provider === "gemini") && (!key || key.length < 10)) {
      saveStatus.textContent = "Enter a valid API key.";
      saveStatus.style.color = "#a85d08";
      return;
    }
    if ((provider === "ollama" || provider === "custom") && !baseUrl) {
      saveStatus.textContent = "Enter an endpoint URL.";
      saveStatus.style.color = "#a85d08";
      return;
    }

    if (provider === "ollama") {
      try {
        baseUrl = MayaAIUtils.normalizeOllamaBaseUrl(baseUrl);
        model = ollamaModelPicker.getModel();
        baseUrlInput.value = baseUrl;
        modelInput.value = model;
      } catch (error) {
        saveStatus.textContent = error.message;
        saveStatus.style.color = "#a85d08";
        return;
      }
    }

    chrome.storage.local.set({ provider, apiKey: key, features, baseUrl, model }, () => {
      if (chrome.runtime.lastError) {
        saveStatus.textContent = `Could not save settings: ${chrome.runtime.lastError.message}`;
        saveStatus.style.color = "#a85d08";
        return;
      }
      saveStatus.textContent = "";
      const original = saveBtn.textContent;
      saveBtn.textContent = "Saved";
      saveBtn.disabled = true;
      setTimeout(() => {
        saveBtn.textContent = original;
        saveBtn.disabled = false;
      }, 1200);
    });
  });
});
