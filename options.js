document.addEventListener('DOMContentLoaded', () => {
  const provider = document.getElementById('provider');
  const apiKey = document.getElementById('apiKey');
  const saveBtn = document.getElementById('saveBtn');
  const resetConsentBtn = document.getElementById('resetConsentBtn');
  const status = document.getElementById('status');
  const baseUrl = document.getElementById('baseUrl');
  const model = document.getElementById('model');
  const apiKeyLabel = document.querySelector('label[for="apiKey"]');
  const baseUrlLabel = document.querySelector('label[for="baseUrl"]');
  const modelLabel = document.querySelector('label[for="model"]');
  const providerNote = document.getElementById('providerNote');

  function updateProviderFields() {
    const usesChromeAI = provider.value === 'chrome';
    const needsKey = provider.value === 'openai' || provider.value === 'gemini';
    const needsEndpoint = provider.value === 'ollama' || provider.value === 'custom';
    apiKeyLabel.hidden = !needsKey;
    apiKey.hidden = !needsKey;
    baseUrlLabel.hidden = !needsEndpoint;
    baseUrl.hidden = !needsEndpoint;
    modelLabel.hidden = usesChromeAI;
    model.hidden = usesChromeAI;
    providerNote.hidden = !usesChromeAI;
    providerNote.textContent = usesChromeAI
      ? "Runs Gemini Nano on-device in supported Chrome 138+ desktop builds. No API key; Chrome may download the model on first use."
      : "";
  }

  provider.addEventListener('change', updateProviderFields);


  // Load settings
  chrome.storage.local.get(['provider', 'apiKey', 'baseUrl', 'model'], (result) => {
    if (result.provider) provider.value = result.provider;
    if (result.apiKey) apiKey.value = result.apiKey;
    if (result.baseUrl) baseUrl.value = result.baseUrl;
    if (result.model) model.value = result.model;
    updateProviderFields();
  });

  // Save settings
  saveBtn.addEventListener('click', () => {
    const settings = {
      provider: provider.value,
      apiKey: apiKey.value,
      baseUrl: baseUrl.value.trim(),
      model: model.value.trim()
    };
    
    chrome.storage.local.set(settings, () => {
      status.textContent = 'Settings saved!';
      setTimeout(() => status.textContent = '', 2000);
    });
  });

  resetConsentBtn.addEventListener('click', () => {
    chrome.storage.local.remove(['dataUseConsents'], () => {
      if (chrome.runtime.lastError) {
        status.textContent = `Could not reset consent: ${chrome.runtime.lastError.message}`;
        return;
      }
      status.textContent = 'Consent reset. You will be asked again before your next AI request.';
    });
  });
});
