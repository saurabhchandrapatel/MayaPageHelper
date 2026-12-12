document.addEventListener('DOMContentLoaded', () => {
  const provider = document.getElementById('provider');
  const apiKey = document.getElementById('apiKey');
  const saveBtn = document.getElementById('saveBtn');
  const status = document.getElementById('status');
  const baseUrl = document.getElementById('baseUrl');
  const model = document.getElementById('model');


  // Load settings
  chrome.storage.local.get(['provider', 'apiKey', 'baseUrl', 'model'], (result) => {
    if (result.provider) provider.value = result.provider;
    if (result.apiKey) apiKey.value = result.apiKey;
    if (result.baseUrl) baseUrl.value = result.baseUrl;
    if (result.model) model.value = result.model;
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
});
