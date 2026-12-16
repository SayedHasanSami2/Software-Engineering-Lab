# VoiceDesk BD frontend

The frontend is a React application built with Vite and Tailwind CSS. Its API is
provided by the separately deployed VoiceDesk backend.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` if you need to override the deployed API URL.
3. Start the development server with `npm run dev`.

The default API base is `https://voice-desk-bd.onrender.com/api`. Override it
with `VITE_API_BASE_URL`; endpoint paths in the frontend are relative to that
base and must not include another `/api` prefix.

Run `npm run build` to create a production build and `npm run lint` to check the
frontend source.