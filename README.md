# Resume Builder V2

A dynamic web-based resume generator that creates professional resumes from user input in real time.

## Features

- JWT-based signup and login
- Save multiple resumes per user
- Real-time resume preview
- 7 elegant templates
- AI suggestion button for summaries and bullet points
- Print and PDF export through the browser print dialog
- No database setup required; data is saved in a JSON file
- Deployment-ready persistent storage path through `DATA_DIR`

## Run

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

## Optional AI Setup

The app works without an AI key and provides local fallback suggestions.

To enable hosted AI suggestions, set:

```bash
EMERGENT_LLM_KEY=your_key_here
```

Optional:

```bash
EMERGENT_LLM_URL=https://api.openai.com/v1/chat/completions
EMERGENT_LLM_MODEL=gpt-4o-mini
```

The server sends an OpenAI-compatible chat completion request.

## Deployment

This project can be deployed on Render, Railway, Fly.io, or any Node.js host.

Recommended Render setup:

1. Push this folder to GitHub.
2. Create a new `Web Service` on Render.
3. Build command: leave empty or use `npm install`.
4. Start command: `npm start`.
5. Add environment variables:

```text
NODE_ENV=production
JWT_SECRET=use-a-long-random-secret
DATA_DIR=/var/data
```

6. Add a persistent disk mounted at:

```text
/var/data
```

Without a persistent disk, saved users/resumes may disappear when the server restarts or redeploys.

The included `render.yaml` can also be used as a starting blueprint.

## PDF Export

Click `PDF` in the app. In the print dialog, choose `Save as PDF`.

## Default Port

The server uses port `3000` by default. You can change it:

```bash
PORT=4000 npm start
```
