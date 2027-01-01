const $ = (id) => document.getElementById(id);
const configFields = {
  provider: $("provider"),
  endpoint: $("endpoint"),
  model: $("model"),
  apiKey: $("apiKey"),
};
const defaults = {
  gemini: {
    endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    model: "gemini-2.5-flash",
  },
  openrouter: {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    model: "google/gemini-2.5-flash",
  },
};
const settingsDialog = $("settingsDialog");
let cameraStream;
let recognition;
let config = loadConfig();

function loadConfig() {
  try {
    return JSON.parse(localStorage.getItem("jarvis-cloud-config") || "{}");
  } catch {
    return {};
  }
}

function showConfig() {
  configFields.provider.value = config.provider || "gemini";
  configFields.endpoint.value = config.endpoint || defaults.gemini.endpoint;
  configFields.model.value = config.model || defaults.gemini.model;
  configFields.apiKey.value = config.apiKey || "";
  $("loadGeminiModels").hidden = configFields.provider.value !== "gemini";
  $("availableModels").hidden = true;
  $("setupCard").hidden = false;
  $("prompt").disabled = true;
  $("micButton").disabled = true;
}

function appendMessage(role, text) {
  const node = document.createElement("article");
  node.className = `bubble ${role}`;
  node.textContent = text;
  $("messages").appendChild(node);
  $("messages").scrollTop = $("messages").scrollHeight;
  return node;
}

function currentVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = speechSynthesis.getVoices();
  const chosen = voices.find((voice) => voice.name === localStorage.getItem("jarvis-cloud-voice"));
  if (chosen) return chosen;
  return voices.find((voice) => /female|woman|samantha|zira|jenny|aria|ava|karen|serena|victoria/i.test(voice.name)) ||
    voices.find((voice) => /ur|hi|en/i.test(voice.lang)) ||
    voices[0];
}

function speak(text) {
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    $("statusText").textContent = "Is browser mein bol kar jawab dena supported nahi.";
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  const style = localStorage.getItem("jarvis-cloud-voice-style") || "playful-female";
  const voice = currentVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = "ur-PK";
  }
  utterance.rate = style === "gentle-female" ? 0.94 : 1.02;
  utterance.pitch = style === "device-default" ? 1 : 1.2;
  utterance.onerror = (event) => {
    $("statusText").textContent = `Voice playback error: ${event.error}`;
  };
  utterance.onend = () => {
    $("statusText").textContent = "Mic daba kar baat karein";
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

function addSpeakButton(message) {
  const button = document.createElement("button");
  button.className = "reply-speak secondary";
  button.type = "button";
  button.textContent = "🔊 Sunao";
  message.dataset.speechText = message.textContent;
  button.addEventListener("click", () => speak(message.dataset.speechText));
  message.appendChild(button);
}

async function askJarvis(prompt, image = null) {
  if (!config.endpoint || !config.model || !config.apiKey) {
    showConfig();
    return;
  }
  appendMessage("user", prompt);
  $("statusText").textContent = "Jarvis soch raha hai...";
  const reply = appendMessage("assistant", "...");
  try {
    const endpoint = new URL(config.endpoint);
    if (endpoint.protocol !== "https:") throw new Error("Secure HTTPS endpoint required.");
    const content = image
      ? [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: image } },
        ]
      : prompt;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        stream: false,
        messages: [
          {
            role: "system",
            content: "You are Jarvis, a helpful voice assistant. Reply briefly in natural Roman Urdu and English.",
          },
          { role: "user", content },
        ],
      }),
    });
    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText) || {};
    } catch {
      result = {};
    }
    if (!response.ok) {
      const detail = result.error?.message || result.message;
      if (response.status === 404) {
        throw new Error(
          `Provider returned 404${detail ? `: ${detail}` : " (model ya endpoint nahi mila)"}. Settings mein "Find available Gemini models" dabayein.`
        );
      }
      throw new Error(detail || `Provider returned ${response.status}`);
    }
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) throw new Error("Provider returned no text answer.");
    reply.textContent = answer.trim();
    addSpeakButton(reply);
  } catch (error) {
    const detail = String(error.message || error).split(config.apiKey).join("[hidden]");
    reply.textContent = `AI se connect nahi hua: ${detail}. Settings mein provider/key check karein.`;
  } finally {
    $("statusText").textContent = "Mic daba kar baat karein";
  }
}

function loadVoiceOptions() {
  if (!("speechSynthesis" in window)) return;
  const saved = localStorage.getItem("jarvis-cloud-voice") || "";
  const select = $("voiceSelect");
  select.replaceChildren(new Option("Automatic selection", ""));
  for (const voice of speechSynthesis.getVoices()) {
    select.add(new Option(`${voice.name} (${voice.lang})`, voice.name));
  }
  select.value = saved;
}

configFields.provider.addEventListener("change", () => {
  const preset = defaults[configFields.provider.value];
  if (preset) {
    configFields.endpoint.value = preset.endpoint;
    configFields.model.value = preset.model;
  }
});

$("saveSetup").addEventListener("click", () => {
  const endpoint = configFields.endpoint.value.trim();
  if (!endpoint || !configFields.model.value.trim() || !configFields.apiKey.value.trim()) {
    alert("Endpoint, model, aur API key teeno required hain.");
    return;
  }
  try {
    if (new URL(endpoint).protocol !== "https:") throw new Error("HTTPS endpoint required");
  } catch {
    alert("Valid HTTPS API endpoint enter karein.");
    return;
  }
  config = {
    provider: configFields.provider.value,
    endpoint,
    model: configFields.model.value.trim(),
    apiKey: configFields.apiKey.value.trim(),
  };
  localStorage.setItem("jarvis-cloud-config", JSON.stringify(config));
  $("setupCard").hidden = true;
  $("prompt").disabled = false;
  $("micButton").disabled = false;
  $("statusText").textContent = "Mic daba kar baat karein";
});

configFields.provider.addEventListener("change", () => {
  $("loadGeminiModels").hidden = configFields.provider.value !== "gemini";
  $("availableModels").hidden = true;
});

$("loadGeminiModels").addEventListener("click", async () => {
  const apiKey = configFields.apiKey.value.trim();
  if (!apiKey) {
    alert("Pehle Gemini API key paste karein.");
    return;
  }

  const button = $("loadGeminiModels");
  button.disabled = true;
  button.textContent = "Models dhoond raha hai...";
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey },
    });
    const responseText = await response.text();
    let result;
    try {
      result = JSON.parse(responseText) || {};
    } catch {
      result = {};
    }
    if (!response.ok) {
      throw new Error(result.error?.message || `Google returned ${response.status}`);
    }

    const models = (result.models || [])
      .filter((model) => model.name && model.supportedGenerationMethods?.includes("generateContent"))
      .map((model) => model.name.replace(/^models\//, ""));
    if (!models.length) throw new Error("Is key ke liye koi text-generation model available nahi mila.");

    const modelSelect = $("availableModels");
    modelSelect.replaceChildren(...models.map((model) => new Option(model, model)));
    modelSelect.hidden = false;
    const preferred = models.includes(configFields.model.value)
      ? configFields.model.value
      : models.find((model) => /flash/i.test(model) && !/preview|experimental/i.test(model)) ||
        models.find((model) => /flash/i.test(model)) ||
        models[0];
    modelSelect.value = preferred;
    configFields.model.value = preferred;
    alert(`Available model select ho gaya: ${preferred}`);
  } catch (error) {
    const detail = String(error.message || error).replaceAll(apiKey, "[hidden]").slice(0, 300);
    alert(`Gemini models nahi milay: ${detail}`);
  } finally {
    button.disabled = false;
    button.textContent = "Find available Gemini models";
  }
});

$("availableModels").addEventListener("change", (event) => {
  configFields.model.value = event.target.value;
});

$("settingsOpen").addEventListener("click", () => {
  loadVoiceOptions();
  settingsDialog.showModal();
});
$("editSetup").addEventListener("click", () => {
  settingsDialog.close();
  showConfig();
});
$("voiceStyle").value = localStorage.getItem("jarvis-cloud-voice-style") || "playful-female";
$("voiceStyle").addEventListener("change", () => {
  localStorage.setItem("jarvis-cloud-voice-style", $("voiceStyle").value);
});
$("voiceSelect").addEventListener("change", () => {
  localStorage.setItem("jarvis-cloud-voice", $("voiceSelect").value);
});
$("previewVoice").addEventListener("click", () => speak("Assalam-o-alaikum! Main Jarvis hoon. Aap se baat karke mujhe bohat khushi hui!"));

$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const prompt = $("prompt").value.trim();
  if (!prompt) return;
  $("prompt").value = "";
  askJarvis(prompt);
});

$("cameraButton").addEventListener("click", async () => {
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    $("cameraPreview").srcObject = null;
    $("cameraButton").textContent = "Camera start";
    $("lookButton").disabled = true;
    return;
  }
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
    $("cameraPreview").srcObject = cameraStream;
    $("cameraButton").textContent = "Camera stop";
    $("lookButton").disabled = false;
  } catch (error) {
    $("statusText").textContent = error.name === "NotAllowedError"
      ? "Camera permission allow karein"
      : "Camera available nahi hua";
  }
});

$("lookButton").addEventListener("click", () => {
  const video = $("cameraPreview");
  if (!video.videoWidth) return;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  askJarvis("Camera frame mein kya dikh raha hai? Roman Urdu mein mukhtasar batao.", canvas.toDataURL("image/jpeg", 0.8));
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "ur-PK";
  recognition.continuous = false;
  recognition.interimResults = false;
  $("micButton").addEventListener("click", () => {
    try {
      recognition.start();
      $("micButton").classList.add("listening");
      $("statusText").textContent = "Sun raha hoon...";
    } catch {
      $("statusText").textContent = "Mic pehle se sun raha hai";
    }
  });
  recognition.addEventListener("result", (event) => {
    $("prompt").value = event.results[0][0].transcript;
    $("chatForm").requestSubmit();
  });
  recognition.addEventListener("end", () => $("micButton").classList.remove("listening"));
  recognition.addEventListener("error", (event) => {
    $("micButton").classList.remove("listening");
    $("statusText").textContent = ["service-not-allowed", "not-allowed"].includes(event.error)
      ? "Browser mic speech supported nahi. Keyboard ka mic/dictation use karein."
      : `Mic error: ${event.error}`;
  });
} else {
  $("micButton").disabled = true;
  $("statusText").textContent = "Voice recognition browser mein supported nahi; text chat works.";
}

if (config.apiKey) {
  $("setupCard").hidden = true;
  $("prompt").disabled = false;
  $("micButton").disabled = false;
} else {
  showConfig();
}
if ("speechSynthesis" in window) {
  loadVoiceOptions();
  speechSynthesis.addEventListener("voiceschanged", loadVoiceOptions);
}
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
