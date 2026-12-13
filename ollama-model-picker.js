(function (root) {
  function attach(elements) {
    let requestId = 0;
    const {
      providerInput,
      baseUrlInput,
      modelInput,
      modelLabel,
      picker,
      modelSelect,
      refreshButton,
      status
    } = elements;

    function addOption(label, value) {
      modelSelect.add(new Option(label, value));
    }

    function setUnavailableOption(label) {
      modelSelect.replaceChildren();
      addOption(label, "");
      modelSelect.disabled = true;
    }

    async function refreshModels() {
      if (providerInput.value !== "ollama") return;
      const currentRequestId = ++requestId;
      const endpoint = baseUrlInput.value.trim() || root.MayaAIUtils.DEFAULT_OLLAMA_BASE_URL;
      refreshButton.disabled = true;
      setUnavailableOption("Loading installed models…");
      status.hidden = false;
      status.textContent = `Checking Ollama at ${endpoint}…`;

      try {
        const normalizedEndpoint = root.MayaAIUtils.normalizeOllamaBaseUrl(endpoint);
        const models = await root.MayaAIUtils.fetchOllamaModels(normalizedEndpoint);
        if (currentRequestId !== requestId || providerInput.value !== "ollama") return;
        baseUrlInput.value = normalizedEndpoint;
        modelSelect.replaceChildren();

        if (!models.length) {
          addOption("No installed models found", "");
          modelSelect.disabled = true;
          status.textContent = "Ollama is running, but no models are installed. Install a model or enter its name manually.";
          return;
        }

        for (const name of models) addOption(name, name);
        const savedModel = modelInput.value.trim();
        if (savedModel && models.includes(savedModel)) {
          modelSelect.value = savedModel;
          modelInput.value = "";
          status.textContent = `${models.length} installed model${models.length === 1 ? "" : "s"} found.`;
        } else {
          modelSelect.value = models[0];
          status.textContent = savedModel
            ? `"${savedModel}" isn't in this Ollama model list. It remains as a manual override; choose a listed model to replace it.`
            : `${models.length} installed model${models.length === 1 ? "" : "s"} found.`;
        }
        modelSelect.disabled = false;
      } catch (error) {
        if (currentRequestId !== requestId || providerInput.value !== "ollama") return;
        setUnavailableOption("Ollama models unavailable");
        status.textContent = `Couldn't reach Ollama at ${endpoint}. Start Ollama or check the endpoint, then refresh. You can enter a model name manually. ${error.message}`;
      } finally {
        if (currentRequestId === requestId) refreshButton.disabled = false;
      }
    }

    function syncProvider() {
      const usesOllama = providerInput.value === "ollama";
      picker.hidden = !usesOllama;
      modelLabel.textContent = usesOllama ? "Manual model name (optional)" : "Model";
      modelInput.placeholder = usesOllama
        ? `Optional override (default: ${root.MayaAIUtils.DEFAULT_OLLAMA_MODEL})`
        : "Provider-specific model name";

      if (!usesOllama) {
        requestId++;
        return;
      }

      if (!baseUrlInput.value.trim()) {
        baseUrlInput.value = root.MayaAIUtils.DEFAULT_OLLAMA_BASE_URL;
      }
      refreshModels();
    }

    providerInput.addEventListener("change", syncProvider);
    baseUrlInput.addEventListener("change", () => {
      if (providerInput.value === "ollama") refreshModels();
    });
    refreshButton.addEventListener("click", refreshModels);
    modelSelect.addEventListener("change", () => {
      if (modelSelect.value) modelInput.value = "";
    });

    return {
      syncProvider,
      refreshModels,
      getModel() {
        return modelInput.value.trim() ||
          modelSelect.value ||
          root.MayaAIUtils.DEFAULT_OLLAMA_MODEL;
      }
    };
  }

  root.MayaOllamaModelPicker = { attach };
})(globalThis);
