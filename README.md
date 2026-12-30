# NOVA AI

NOVA AI is your chat interface for local Ollama models, Claude, Gemini, and Kimi.

## Run locally

Serve the `src` directory with any static server:

```bash
python3 -m http.server 4173 --directory src
```

Open `http://localhost:4173`, then use **AI connections** to set up a provider.

For no provider API charge, install Ollama, download a model (for example `ollama run llama3.2`), and enable **Local chat**. Local inference uses your device and needs no API key; available speed and model quality depend on your hardware. Ollama must allow requests from the web app's origin.

Claude, Gemini, and Kimi require your own provider accounts and API keys. Their usage may be billed or limited by those providers; NOVA AI does not issue free keys. Keys are held in this browser tab's session storage and sent only to the selected provider.
