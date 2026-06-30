# Deploy And Share

Right now `http://localhost:3000` works only on your computer. To let others open the app on their phones or laptops, deploy it online.

## Best Simple Option: Render

1. Upload this project folder to a GitHub repository.
2. Go to Render and create a new `Web Service`.
3. Connect your GitHub repository.
4. Use these settings:

```text
Runtime: Node
Build Command: npm install
Start Command: npm start
Health Check Path: /health
```

5. Add these environment variables:

```text
NODE_ENV=production
JWT_SECRET=make-this-a-long-random-secret
DATA_DIR=/var/data
```

6. Add a persistent disk:

```text
Mount path: /var/data
Size: 1 GB
```

After deployment, Render gives you a public URL. That is the link you can share with others.

## AI Suggestions

The app already works without an AI key. It uses local fallback suggestions.

To enable hosted AI suggestions, add:

```text
EMERGENT_LLM_KEY=your_key
```

Optional OpenAI-compatible settings:

```text
EMERGENT_LLM_URL=https://api.openai.com/v1/chat/completions
EMERGENT_LLM_MODEL=gpt-4o-mini
```

## Important

Do not share `localhost` links. They are private to your own computer.

Share only the public deployment URL, for example:

```text
https://your-resume-builder.onrender.com
```
