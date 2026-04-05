# Product Training Bot

A deployment-ready starter for running an AI agent on a live website with:

- React
- TypeScript
- HTML + CSS
- Express server for secure Gemini API calls

## What This Repo Includes

- A React + TypeScript frontend chat interface
- A small Node/Express backend with `/api/agent`
- Environment-based Gemini configuration
- Production build scripts for both client and server

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Copy the environment template:

```bash
cp .env.example .env
```

3. Add your Gemini API key to `.env`.

4. Start the app in development:

```bash
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies API requests to the backend on `http://localhost:3001`.

## Production Build

```bash
npm run build
npm start
```

This builds:

- `dist/` for the React frontend
- `dist-server/` for the Express server

The production server serves the built frontend and handles `/api/agent` requests.

## Environment Variables

- `GEMINI_API_KEY`: required, server-only secret
- `GEMINI_MODEL`: optional model name, defaults to `gemini-2.5-flash`
- `GEMINI_SYSTEM_PROMPT`: optional system instructions for your agent
- `PORT`: optional backend port, defaults to `3001`
- `HOST`: optional bind host, defaults to `127.0.0.1` for local development

## Deployment Notes

- Never expose `GEMINI_API_KEY` in frontend code.
- Set environment variables in your hosting platform.
- For public deployment, set `HOST=0.0.0.0` unless your platform provides a different host requirement.
- Run `npm run build` during deployment and `npm start` as the server command.

## Suggested Next Steps

- Add authentication before exposing the agent to customers
- Store conversations in a database if you need history
- Add rate limiting and moderation for public traffic
