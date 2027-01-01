# Jarvis for iPad

A small installable PWA for iPad, laptop, or phone. The app is static and calls the OpenAI-compatible AI provider you configure directly from your device.

## Install

1. Open the deployed Pages link in Safari.
2. Tap **Share → Add to Home Screen**.
3. Open Jarvis, enter your provider, model, and API key once, then save.

Microphone and camera permissions work from the HTTPS Pages site. Local AI/Ollama is not included in this hosted version.

## AI provider and privacy

- API keys are stored in that browser's local storage and sent directly from the device to the endpoint you choose.
- The app source is public. Do not paste keys into source files or GitHub.
- Provider free tiers, access, and pricing can change. This app does not include an AI service or promise free usage.
- Providers must permit browser CORS requests to their API endpoint.
- The selected provider receives your prompts and any camera image you submit.

## Deploy

GitHub Actions publishes the repository root to GitHub Pages on pushes to `main`.
If Pages has not been enabled for the repository yet, the owner must open **Settings → Pages** and select **GitHub Actions** as the build source once.
