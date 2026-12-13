// content.js — Lightweight, safer rewrite with voice playback controls
(() => {
  let selectedText = "";
  let lastSelectedText = "";
  let ui = null;
  let lastRange = null;
  let rafId = null;

  // 🎤 Voice state
  let currentUtterance = null;
  let isPaused = false;
  let isMuted = false;

  const AI_ACTIONS = [
    { id: "summarize",  label: "Summarize" },
    { id: "quiz",       label: "Quiz" },
    { id: "voice",      label: "Voice" },
    { id: "paraphrase", label: "Paraphrase" },
    { id: "explain",    label: "Explain" },
    { id: "highlight",  label: "Key Points" },
  ];

  const ACTION_ICONS = {
    summarize: [
      ["path", { d: "M7 3.75h7l4 4v12.5H7z" }],
      ["path", { d: "M14 3.75v4h4M9.5 12h6M9.5 15h6" }]
    ],
    quiz: [
      ["rect", { x: "6", y: "4.75", width: "12", height: "15", rx: "2" }],
      ["path", { d: "M9 4.75v-1h6v1M9 10h1.5v1.5H9zM13 10.75h2.5M9 14h1.5v1.5H9zM13 14.75h2.5" }]
    ],
    voice: [
      ["rect", { x: "9", y: "3.5", width: "6", height: "11", rx: "3" }],
      ["path", { d: "M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3M9 20h6" }]
    ],
    paraphrase: [
      ["path", { d: "M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" }]
    ],
    explain: [
      ["circle", { cx: "12", cy: "12", r: "8.25" }],
      ["path", { d: "M12 11v5" }],
      ["circle", { cx: "12", cy: "8", r: ".65", fill: "currentColor", stroke: "none" }]
    ],
    highlight: [
      ["path", { d: "M6 6.5h1.5M10 6.5h8M6 12h1.5M10 12h8M6 17.5h1.5M10 17.5h8" }]
    ]
  };

  function createActionIcon(actionId) {
    const namespace = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(namespace, "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("width", "16");
    icon.setAttribute("height", "16");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");

    for (const [tagName, attributes] of ACTION_ICONS[actionId]) {
      const shape = document.createElementNS(namespace, tagName);
      for (const [name, value] of Object.entries(attributes)) {
        shape.setAttribute(name, value);
      }
      icon.appendChild(shape);
    }

    return icon;
  }

  // === Root (same as before) ===
  function ensureUIRoot() {
    if (ui) return ui;
    const root = document.createElement("div");
    root.id = "ou-assistant-root";
    root.style.all = "initial";
    root.style.position = "fixed";
    root.style.inset = "0";
    root.style.pointerEvents = "none";
    root.style.zIndex = "2147483647";
    const shadow = root.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      :host {
        --ou-bg:#fff;--ou-fg:#17171c;--ou-brand:#1d1d21;--ou-accent:#b66d16;
        --ou-icon:#66656b;
        --ou-border:#ebe9e4;--ou-elev:0 18px 50px rgba(25,22,17,0.24);
        --ou-radius:16px;--ou-font:Inter,ui-sans-serif,system-ui,Segoe UI,Roboto;
      }
      .ou-toolbar{position:absolute;background:var(--ou-bg);border:1px solid var(--ou-border);
        border-radius:14px;box-shadow:var(--ou-elev);display:flex;gap:4px;
        padding:5px;pointer-events:auto;font-family:var(--ou-font);font-size:12px;}
      .ou-btn{cursor:pointer;border:0;border-radius:9px;padding:7px 9px;background:#fafaf8;
        color:#4d4d54;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:6px;
        white-space:nowrap;transition:background .15s ease,color .15s ease;}
      .ou-btn svg{display:block;flex:none;color:var(--ou-icon);stroke:currentColor;stroke-width:1.65;
        stroke-linecap:round;stroke-linejoin:round;fill:none;}
      .ou-btn:hover{background:#f8f3ea;color:#704511;}
      .ou-btn:hover svg{color:#8a642e;}
      .ou-btn:focus-visible{outline:2px solid #b66d16;outline-offset:2px;}
      .ou-overlay{position:fixed;bottom:20px;right:20px;background:#1d1d21;color:#fff;
        border-radius:12px;padding:11px 14px;font-size:12px;pointer-events:auto;box-shadow:var(--ou-elev);}
      .ou-spinner{width:18px;height:18px;border:3px solid rgba(255,255,255,0.2);
        border-top-color:#fff;border-radius:50%;animation:spin 1s linear infinite;}
      @keyframes spin{to{transform:rotate(360deg)}}
      .ou-bubble{position:fixed;bottom:24px;right:24px;width:min(420px,92vw);
        background:var(--ou-bg);color:var(--ou-fg);border-radius:var(--ou-radius);
        box-shadow:var(--ou-elev);overflow:hidden;pointer-events:auto;
        animation:fade .2s ease both;display:grid;grid-template-rows:auto 1fr auto;}
      @keyframes fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
      .ou-bubble__header{background:#fff;color:var(--ou-fg);padding:12px 14px;border-bottom:1px solid var(--ou-border);
        display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:800;}
      .ou-iconbtn{background:transparent;border:0;color:#777782;cursor:pointer;
        font-size:18px;padding:2px 4px;}
      .ou-voice-controls{display:flex;gap:6px;padding:6px 12px;border-top:1px solid var(--ou-border);
        justify-content:flex-end;}
      .ou-voice-btn{border:none;background:var(--ou-brand);color:#fff;border-radius:6px;
        padding:4px 8px;cursor:pointer;font-size:13px;}
      .ou-voice-btn:hover{background:#155fa0;}
      .ou-bubble__content{padding:16px;overflow:auto;font-size:13px;line-height:1.65;background:#f7f7f4;}
      .ou-bubble__footer{padding:8px 12px;font-size:10px;color:#aaa9b0;text-align:right;text-transform:uppercase;letter-spacing:.06em;}
      .ou-consent-dialog{pointer-events:auto;width:min(440px,calc(100vw - 40px));max-width:440px;padding:22px;border:1px solid var(--ou-border);
        border-radius:16px;background:#fff;color:var(--ou-fg);box-shadow:var(--ou-elev);font:13px/1.6 var(--ou-font);}
      .ou-consent-dialog::backdrop{background:rgba(20,18,16,.48);}
      .ou-consent-dialog h2{margin:0 0 10px;font-size:17px;line-height:1.3;}
      .ou-consent-dialog p{margin:0;color:#55545b;}
      .ou-consent-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:20px;}
      .ou-consent-actions button{border:1px solid var(--ou-border);border-radius:9px;padding:9px 13px;
        background:#f7f6f2;color:#39383d;font:700 12px var(--ou-font);cursor:pointer;}
      .ou-consent-actions button[data-consent-accept]{border-color:#1d1d21;background:#1d1d21;color:#fff;}
    `;
    shadow.appendChild(style);
    document.documentElement.appendChild(root);
    ui = { root, shadow, toolbar: null, bubble: null, overlay: null };
    return ui;
  }
  
  

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse)=>{
    if (msg.type === "PING") {
      sendResponse({ status: "ready" });
      return true;
    }
    if (msg.type === "GET_PAGE_CONTEXT") {
      const pageText = document.body?.innerText || "";
      const currentSelection = window.getSelection()?.toString().trim() || "";
      const selection = currentSelection || lastSelectedText;
      sendResponse({
        context: pageText.slice(0, 10000),
        selection: selection.slice(0, 10000),
        pageTruncated: pageText.length > 10000,
        selectionTruncated: selection.length > 10000
      });
      return true;
    }
  });

  // === Selection Handling ===
  document.addEventListener("selectionchange", () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(onSelectionChange);
  });

  function onSelectionChange() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim() || sel.rangeCount === 0) {
      removeToolbar();
      selectedText = "";
      return;
    }
    const text = sel.toString().trim();
    if (text.length > 10000) {
      removeToolbar();
      selectedText = "";
      lastSelectedText = "";
      return;
    }
    selectedText = text;
    lastSelectedText = text;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    showToolbar(rect);
  }

  function showToolbar(rect) {
    const { shadow } = ensureUIRoot();
    if (!ui.toolbar) {
      ui.toolbar = document.createElement("div");
      ui.toolbar.className = "ou-toolbar";
      AI_ACTIONS.forEach(({ id, label }) => {
        const b = document.createElement("button");
        b.className = "ou-btn";
        b.type = "button";
        b.appendChild(createActionIcon(id));
        const labelSpan = document.createElement("span");
        labelSpan.textContent = label;
        b.appendChild(labelSpan);
        b.onclick = () => handleAction(id);
        ui.toolbar.appendChild(b);
      });
      shadow.appendChild(ui.toolbar);
    }
    const top = Math.max(rect.top + window.scrollY - ui.toolbar.offsetHeight - 8, 8);
    const left = Math.min(rect.left + window.scrollX, window.innerWidth - ui.toolbar.offsetWidth - 8);
    ui.toolbar.style.top = `${top}px`;
    ui.toolbar.style.left = `${Math.max(left, 8)}px`;
  }
  // function removeToolbar() { ui?.toolbar?.remove(); ui.toolbar = null; }
  function removeToolbar() {
    ui?.toolbar?.remove?.();
    if (ui) ui.toolbar = null;
  }

  // === Overlay ===
  function showOverlay() {
    const { shadow } = ensureUIRoot();
    removeOverlay();
    const o = document.createElement("div");
    o.className = "ou-overlay";
    o.innerHTML = `<div style="display:flex;align-items:center;gap:8px">
      <div class="ou-spinner"></div><span>🤖 Thinking...</span></div>`;
    shadow.appendChild(o);
    ui.overlay = o;
  }
  function removeOverlay() { ui?.overlay?.remove(); ui.overlay = null; }

  // === Result Bubble + Voice ===
  function showResultBubble(result, action = "general") {
    const { shadow } = ensureUIRoot();
    removeBubble();

    const bubble = document.createElement("section");
    bubble.className = "ou-bubble";
    const header = document.createElement('header');
    header.className = 'ou-bubble__header';
    header.innerHTML = '<span>Maya Page Helper</span><button class="ou-iconbtn" data-cmd="close">✖</button>';
    
    const content = document.createElement('div');
    content.className = 'ou-bubble__content';
    content.innerHTML = sanitizeHTML(result);
    
    const footer = document.createElement('footer');
    footer.className = 'ou-bubble__footer';
    footer.textContent = 'Powered by Maya Page Helper';
    
    bubble.appendChild(header);
    bubble.appendChild(content);
    bubble.appendChild(footer);

    // Voice Control Buttons (only for "voice" action)
    if (action === "voice") {
      const vc = document.createElement("div");
      vc.className = "ou-voice-controls";
      const buttons = [
        { cmd: 'pause', text: '⏸ Pause' },
        { cmd: 'resume', text: '▶️ Resume' },
        { cmd: 'mute', text: '🔇 Mute' },
        { cmd: 'stop', text: '⏹ Stop' }
      ];
      buttons.forEach(({cmd, text}) => {
        const btn = document.createElement('button');
        btn.className = 'ou-voice-btn';
        btn.dataset.vc = cmd;
        btn.textContent = text;
        vc.appendChild(btn);
      });
      bubble.appendChild(vc);
      startVoice(stripHTML(result), vc);
    }

    shadow.appendChild(bubble);
    ui.bubble = bubble;

    // Event listeners
    bubble.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.cmd === "close") {
        stopVoice();
        removeBubble();
      }
    });
  }

  function removeBubble() {
    stopVoice();
    ui?.bubble?.remove?.();
    ui.bubble = null;
  }

  // === Voice Playback Management ===
  function startVoice(text, controls) {
    stopVoice();
    setTimeout(() => {
      currentUtterance = new SpeechSynthesisUtterance(text);
      currentUtterance.pitch = 1;
      currentUtterance.rate = 1;
      currentUtterance.volume = isMuted ? 0 : 1;
      window.speechSynthesis.speak(currentUtterance);
      attachVoiceControls(controls);
    }, 150);
  }
  function attachVoiceControls(controls) {
    controls.querySelectorAll("button").forEach(btn => {
      btn.onclick = () => handleVoiceControl(btn.dataset.vc, btn);
    });
  }
  function handleVoiceControl(cmd, btn) {
    switch (cmd) {
      case "pause": window.speechSynthesis.pause(); isPaused = true; break;
      case "resume": window.speechSynthesis.resume(); isPaused = false; break;
      case "mute":
        isMuted = !isMuted;
        btn.textContent = isMuted ? "🔈 Unmute" : "🔇 Mute";
        if (currentUtterance) currentUtterance.volume = isMuted ? 0 : 1;
        break;
      case "stop": stopVoice(); break;
    }
  }
  function stopVoice() {
    try { window.speechSynthesis.cancel(); } catch {}
    currentUtterance = null;
    isPaused = false;
  }

  // === AI Action ===
  function handleAction(action) {
    removeToolbar();
    if (!selectedText || selectedText.length > 10000) {
      showResultBubble('❌ Selected text is too long or invalid.');
      return;
    }
    const text = selectedText;
    getConsentSettings((error, settings) => {
      if (error) return showResultBubble(`❌ ${error.message}`);
      const provider = MayaAIUtils.normalizeProvider(settings.provider);
      const identity = MayaAIUtils.getDataUseConsentIdentity(provider, settings.baseUrl);
      if (settings.dataUseConsents?.[provider] === identity) {
        runAIAction(action, text, provider);
        return;
      }

      showDataUseConsent(
        provider,
        identity,
        MayaAIUtils.buildDataUseDisclosure(provider, settings.baseUrl),
        () => runAIAction(action, text, provider),
        () => showResultBubble("Request canceled. No text was sent.", action)
      );
    });
  }

  function runAIAction(action, text, provider) {
    showOverlay();

    const sendAction = () => {
      try {
        chrome.runtime.sendMessage({ type: "RUN_AI_ACTION", action, text }, (response) => {
          removeOverlay();
          if (chrome.runtime.lastError) {
            showResultBubble(`❌ ${chrome.runtime.lastError.message}`);
            return;
          }
          if (response?.consentRequired) {
            showDataUseConsent(
              response.provider,
              response.consentIdentity,
              response.disclosure,
              () => runAIAction(action, text, response.provider),
              () => showResultBubble("Request canceled. No text was sent.", action)
            );
            return;
          }
          showResultBubble(response?.result || "❌ No response from AI", action);
        });
      } catch (error) {
        removeOverlay();
        showResultBubble(`❌ ${error.message}`, action);
      }
    };

    if (provider !== "chrome") {
      sendAction();
      return;
    }

    const openSidebar = globalThis.openMayaPageHelperSidebar;
    if (typeof openSidebar !== "function") {
      removeOverlay();
      showResultBubble("❌ Could not open Maya chat for Chrome's on-device AI.", action);
      return;
    }

    try {
      Promise.resolve(openSidebar()).then(sendAction).catch((error) => {
        removeOverlay();
        showResultBubble(`❌ ${error.message}`, action);
      });
    } catch (error) {
      removeOverlay();
      showResultBubble(`❌ ${error.message}`, action);
    }
  }

  function getConsentSettings(callback) {
    chrome.storage.local.get(["provider", "baseUrl", "dataUseConsents"], (settings) => {
      if (chrome.runtime.lastError) {
        callback(new Error(chrome.runtime.lastError.message));
        return;
      }
      callback(null, settings);
    });
  }

  function saveDataUseConsent(provider, identity, callback) {
    chrome.storage.local.get(["dataUseConsents"], (settings) => {
      if (chrome.runtime.lastError) {
        showResultBubble(`❌ ${chrome.runtime.lastError.message}`);
        return;
      }
      const consents = settings.dataUseConsents && typeof settings.dataUseConsents === "object" &&
        !Array.isArray(settings.dataUseConsents)
        ? settings.dataUseConsents
        : {};
      consents[provider] = identity;
      chrome.storage.local.set({ dataUseConsents: consents }, () => {
        if (chrome.runtime.lastError) {
          showResultBubble(`❌ ${chrome.runtime.lastError.message}`);
          return;
        }
        callback();
      });
    });
  }

  function showDataUseConsent(provider, identity, disclosure, onContinue, onCancel) {
    const { shadow } = ensureUIRoot();
    const dialog = document.createElement("dialog");
    dialog.className = "ou-consent-dialog";
    dialog.setAttribute("aria-labelledby", "ou-consent-title");
    dialog.setAttribute("aria-describedby", "ou-consent-description");

    const title = document.createElement("h2");
    title.id = "ou-consent-title";
    title.textContent = "Before you use AI";
    const message = document.createElement("p");
    message.id = "ou-consent-description";
    message.textContent = disclosure;
    const actions = document.createElement("div");
    actions.className = "ou-consent-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    const accept = document.createElement("button");
    accept.type = "button";
    accept.dataset.consentAccept = "true";
    accept.textContent = "Continue";
    actions.append(cancel, accept);
    dialog.append(title, message, actions);

    let settled = false;
    const close = (accepted) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      if (accepted) saveDataUseConsent(provider, identity, onContinue);
      else onCancel();
    };
    cancel.addEventListener("click", () => close(false));
    accept.addEventListener("click", () => close(true));
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      close(false);
    });

    shadow.appendChild(dialog);
    dialog.showModal();
    cancel.focus();
  }

  // === Utils ===
  function sanitizeHTML(text = "") {
    if (typeof text !== 'string') return '';
    return escapeHTML(text).replace(/\n/g, "<br>");
  }
  function escapeHTML(s) { 
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); 
  }
  function stripHTML(s) { 
    const div = document.createElement("div"); 
    div.textContent = s; 
    return div.textContent || ""; 
  }

  // ESC closes everything
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      removeToolbar(); removeOverlay(); removeBubble(); stopVoice();
    }
  });
})();
