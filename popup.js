document.addEventListener("DOMContentLoaded", () => {
  // Get references to UI elements
  const aiProvider = document.getElementById("aiProvider");
  const apiKey = document.getElementById("apiKey");
  const summaryCheckbox = document.getElementById("summary");
  const quizCheckbox = document.getElementById("quiz");
  const voiceCheckbox = document.getElementById("voice");
  const baseUrlInput = document.getElementById("baseUrl");
  const modelInput = document.getElementById("model");
  const baseUrlSection = baseUrlInput.closest(".section");
  const apiKeySection = apiKey.closest(".section");
  const modelSection = modelInput.closest(".section");
  const providerNote = document.getElementById("providerNote");

  function updateProviderFields() {
    const provider = aiProvider.value;
    const needsKey = provider === "openai" || provider === "gemini";
    const needsEndpoint = provider === "ollama" || provider === "custom";
    const usesChromeAI = provider === "chrome";
    apiKeySection.hidden = !needsKey;
    baseUrlSection.hidden = !needsEndpoint;
    modelSection.hidden = usesChromeAI;
    providerNote.hidden = !usesChromeAI;
    providerNote.textContent = usesChromeAI
      ? "Runs Gemini Nano on-device in supported Chrome 138+ desktop builds. No API key; Chrome may download the model on first use."
      : "";
  }

  aiProvider.addEventListener("change", updateProviderFields);
  const saveBtn = document.getElementById("saveConfig");
  const saveStatus = document.getElementById("saveStatus");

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
    const provider = aiProvider.value;
    const key = apiKey.value;
    const features = {
      summary: summaryCheckbox.checked,
      quiz: quizCheckbox.checked,
      voice: voiceCheckbox.checked
    };
    const baseUrl = baseUrlInput.value.trim();
    const model = modelInput.value.trim();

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
    
    chrome.storage.local.set({ provider, apiKey: key, features, baseUrl, model }, () => {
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
