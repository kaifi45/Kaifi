# NOVA AI

NOVA AI is your chat interface for local Ollama models, Claude, Gemini, and Kimi.

## Run locally

Serve the `src` directory with any static server:

```bash
python3 -m http.server 4173 --directory src
```

Open `http://localhost:4173`, then use **AI connections** to set up a provider.

For credential-free Chinese-language chat, install Ollama and run `ollama run qwen2.5:3b`. In **AI connections**, enable **Local chat** and use `qwen2.5:3b` as the model name. Local inference runs on your device and needs no API key; speed and quality depend on your hardware. Ollama must allow requests from the web app's origin.

Cloud providers such as Claude, Gemini, and Kimi require their own provider accounts and API keys; a consumer AI subscription does not replace an API key. Their usage may be billed or limited by those providers. Keys are held in this browser tab's session storage and sent only to the selected provider.
