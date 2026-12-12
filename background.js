 
importScripts("ai-utils.js");

const MayaUtils = globalThis.MayaAIUtils;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  
  if (request.type === "RUN_AI_ACTION") {
    // Validate input
    if (!request.action || !request.text || request.text.length > 50000) {
      sendResponse({ result: '❌ Invalid input provided.' });
      return;
    }
    
    handleAction(request.action, request.text)
      .then(result => {
        sendResponse({ result });
      })
      .catch(err => {
        sendResponse({ result: `❌ Error: ${err.message}` });
      });
    return true; // keep channel open for async
  } 
  // Add this new handler
  if (request.type === "GET_PAGE_CONTEXT") {
    generateReplySuggestions(request.pageContent)
      .then(suggestions => {
        sendResponse({ suggestions });
      })
      .catch(err => {
        sendResponse({ suggestions: [], error: err.message });
      });
    return true; // keep channel open for async
  }

});

async function handleAction(action, text) {

  // Load user configuration from storage (use local for security)
  const storage = await new Promise(resolve =>
    chrome.storage.local.get(["provider", "apiKey", "features", "baseUrl", "model"], resolve)
  );
  const provider = MayaUtils.normalizeProvider(storage.provider);
  const apiKey = storage.apiKey || "";
  const features = storage.features || { summary: true, quiz: true, voice: true };



  // Optional: check if feature enabled
  if (action === "summarize" && !features.summary) return "❌ Summary feature not enabled.";
  if (action === "quiz" && !features.quiz) return "❌ Quiz feature not enabled.";
  if (action === "voice" && !features.voice) return "❌ Voice feature not enabled.";
  
  // Build prompt
  const prompt = MayaUtils.buildPrompt(action, text);


  
  try {
    // Use the callLLM function with appropriate parameters
    const result = await callLLM(provider, apiKey, prompt, 0.7, 500, storage);
    return result;
  } catch (e) {
    return `❌ ${e.message}`;
  }
}


 

/**
 * Generic function to call LLM APIs
 */
/**
 * Generic function to call LLM APIs with rate limiting and caching
 */
async function callLLM(provider, apiKey, prompt, temperature = 0.7, maxTokens = 500, settings = {}) {

  // API keys are required only for hosted providers.
  if ((provider === "gemini" || provider === "openai") &&
      (!apiKey || typeof apiKey !== "string" || apiKey.length < 10)) {
    throw new Error(`Invalid API key for ${provider}. Please check your settings.`);
  }
  
  // Validate prompt
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('Invalid input provided.');
  }

  // Check input size
  if (prompt.length > 50000) {
    prompt = prompt.substring(0, 50000) + "... [content truncated]";
  }

  try {
    // Check cache first
    const cachedResponse = getCachedResponse(prompt, provider);
    if (cachedResponse) {
      return cachedResponse;
    }

    // Apply rate limiting
    checkRateLimit(apiKey);
    
    let result = "No response";

    if (provider === "gemini") {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const res = await fetchWithRetry(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model || "gemini-2.5-flash")}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature, maxOutputTokens: maxTokens }
            }),
            signal: controller.signal
          }
        );
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`Gemini API error: ${res.status} ${res.statusText}`);
        const data = await res.json();
        result = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No response from Gemini";
      } catch (e) {
        clearTimeout(timeoutId);
        if (e.name === 'AbortError') throw new Error('Request timed out after 30 seconds');
        throw e;
      }
    }
    else if (provider === "openai") {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      try {
        const res = await fetchWithRetry(
          "https://api.openai.com/v1/chat/completions", 
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: settings.model || "gpt-4o-mini",
              messages: [{ role: "user", content: prompt }],
              temperature,
              max_tokens: maxTokens
            }),
            signal: controller.signal
          }
        );
        
        clearTimeout(timeoutId);
        
        if (!res.ok) {
          throw new Error(`OpenAI API error: ${res.status} ${res.statusText}`);
        }
        
        const data = await res.json();
        result = data?.choices?.[0]?.message?.content || "No response from OpenAI";
      } catch (e) {
        clearTimeout(timeoutId);
        if (e.name === 'AbortError') {
          throw new Error('Request timed out after 30 seconds');
        }
        throw e;
      }
    }
    else if (provider === "ollama") {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const baseUrl = (settings.baseUrl || "http://localhost:11434").replace(/\/$/, "");
      try {
        const res = await fetchWithRetry(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: settings.model || "llama3.2",
            stream: false,
            messages: [{ role: "user", content: prompt }],
            options: { temperature, num_predict: maxTokens }
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`Ollama API error: ${res.status} ${res.statusText}`);
        const data = await res.json();
        result = data?.message?.content || "No response from Ollama";
      } catch (e) {
        clearTimeout(timeoutId);
        if (e.name === "AbortError") throw new Error("Request timed out after 30 seconds");
        throw e;
      }
    }
    else if (provider === "custom") {
      const baseUrl = settings.baseUrl;
      if (!baseUrl) throw new Error("Custom API endpoint is not configured.");
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const res = await fetchWithRetry(baseUrl, {
          method: "POST",
          headers: {
            ...(apiKey ? { "Authorization": `Bearer ${apiKey}` } : {}),
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: settings.model || undefined,
            messages: [{ role: "user", content: prompt }],
            temperature,
            max_tokens: maxTokens
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!res.ok) throw new Error(`Custom API error: ${res.status} ${res.statusText}`);
        const data = await res.json();
        result = data?.choices?.[0]?.message?.content || data?.response || data?.result || "No response";
      } catch (e) {
        clearTimeout(timeoutId);
        if (e.name === "AbortError") throw new Error("Request timed out after 30 seconds");
        throw e;
      }
    }

    // Cache the successful response
    setCachedResponse(prompt, provider, result);
    
    return result;

  } catch (e) {
    throw new Error(`Error calling ${provider}: ${e.message}`);
  }
}


/**
 * Generate quick reply suggestions based on page content
 */
async function generateReplySuggestions(pageContent) {
  
  // Load user configuration
  const storage = await new Promise(resolve =>
    chrome.storage.local.get(["provider", "apiKey", "features", "baseUrl", "model"], resolve)
  );
  const provider = MayaUtils.normalizeProvider(storage.provider);
  const apiKey = storage.apiKey || "";
  
  // Create a prompt for generating reply suggestions
  const prompt = `
Based on the following content, generate 3-5 short, helpful reply suggestions that a user might want to use in a conversation about this topic. 
Each suggestion should be concise (under 140 characters) and ready to use.
Return ONLY a JSON array of strings with no additional text.

Content:
${pageContent.substring(0, 5000)}
`;

  try {
    const result = await callLLM(provider, apiKey, prompt, 0.7, 300, storage);
    
    // Try to parse the result as JSON
    try {
      // Handle cases where the model might add explanatory text before/after the JSON
      const jsonMatch = result.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const suggestions = JSON.parse(jsonMatch[0]);
        return Array.isArray(suggestions) ? suggestions : [];
      }
      return [];
    } catch (parseError) {
      // Fallback: try to extract suggestions line by line if JSON parsing fails
      return result
        .split('\n')
        .filter(line => line.trim().startsWith('"') || line.trim().startsWith('-'))
        .map(line => line.replace(/^["-]\s*/, '').replace(/"[,.]?$/, ''))
        .filter(line => line.length > 0 && line.length < 140)
        .slice(0, 5);
    }
  } catch (e) {
    throw new Error(`Failed to generate suggestions: ${e.message}`);
  }
}


async function fetchWithRetry(url, options, maxRetries = 3) {
  let lastError;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastError = err;
      
      if (typeof err === "object" && err !== null && err.name === "AbortError") throw err;
      
      // Wait before retrying (exponential backoff)
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }
  
  throw lastError;
}

// Rate limiting implementation
const apiCallTracker = {};

function checkRateLimit(apiKey) {
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const maxCalls = 60; // Max calls per minute (adjust based on API limits)
  
  if (!apiCallTracker[apiKey]) {
    apiCallTracker[apiKey] = [];
  }
  
  // Remove old calls outside the window
  apiCallTracker[apiKey] = apiCallTracker[apiKey].filter(time => now - time < windowMs);
  
  if (apiCallTracker[apiKey].length >= maxCalls) {
    throw new Error('Rate limit exceeded. Please wait before making more requests.');
  }
  
  // Record this call
  apiCallTracker[apiKey].push(now);
}

// Caching implementation
const responseCache = new Map();

function getCacheKey(prompt, provider) {
  return MayaUtils.makeCacheKey(provider, prompt);
}

function getCachedResponse(prompt, provider) {
  const key = getCacheKey(prompt, provider);
  const cached = responseCache.get(key);
  
  if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) { // 5 minute cache
    return cached.response;
  }
  
  return null;
}

function setCachedResponse(prompt, provider, response) {
  const key = getCacheKey(prompt, provider);
  responseCache.set(key, {
    response,
    timestamp: Date.now()
  });
  
  // Limit cache size to prevent memory issues
  if (responseCache.size > 100) {
    // Remove oldest entry
    const firstKey = responseCache.keys().next().value;
    responseCache.delete(firstKey);
  }
}



 