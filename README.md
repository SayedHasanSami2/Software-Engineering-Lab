# VoiceDesk BD

VoiceDesk BD includes a React frontend built with Vite and a Node.js/Express API.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and configure the database and AI provider
   settings for the backend. Set `VITE_API_BASE_URL` to the API base URL used by
   the frontend.
3. Start the frontend with `npm run dev` and the backend with
   `npm run dev:server`.

The frontend defaults to `https://voice-desk-bd.onrender.com/api`. Endpoint
paths are relative to that base and must not include another `/api` prefix.

## Validation

- `npm run build` builds the frontend.
- `npm run lint` checks the frontend source.
- `npm test` runs the backend tests.