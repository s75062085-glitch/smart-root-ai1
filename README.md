# SMART ROOT AI — Full-stack website

A responsive website with two AI features:
1. AI Farmer Assistant (Hindi/English)
2. AI Plant Disease Photo Screening (multimodal image analysis)

## Important accuracy note
The photo feature uses a general-purpose Gemini vision model to screen visible symptoms. It is **not** a crop-specific, scientifically validated disease classifier and does not provide a certified diagnosis or calibrated disease probability. Confirm important cases with a local Krishi Vigyan Kendra (KVK) or qualified agricultural expert.

## Requirements
- Node.js 20 or newer
- A Gemini API key from Google AI Studio: https://aistudio.google.com/app/apikey

## Run on a laptop
1. Extract this ZIP.
2. Open the extracted `SMART_ROOT_AI_Website` folder in a terminal.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Open `.env` and paste your own key after `GEMINI_API_KEY=`.
6. Run `npm start`.
7. Open `http://localhost:3000` in Chrome.

The API key stays in the server-side `.env` file. Never paste it into `public/index.html`, screenshots, or a public GitHub repository.

## Run on a tablet
The easiest reliable way is to deploy this Node.js project to a hosting provider that supports Node applications, set `GEMINI_API_KEY` as a private environment variable in the hosting dashboard, then open the hosted HTTPS URL on your tablet. Do not try to open `index.html` directly: the backend API must be running.

## API routes
- `GET /api/health` — server and API-key status
- `POST /api/chat` — JSON `{ "message": "...", "language": "en" }`
- `POST /api/diagnose` — multipart form: `leaf` image, `crop`, `notes`, `language`

## Security included
- API key is read only on the server
- Helmet security headers
- Rate limiting on API routes
- 7 MB image upload limit and MIME-type checks
- No permanent image storage; uploaded image is processed in memory

## Troubleshooting
- `API key needed`: check `.env` spelling and restart the server.
- `API key invalid`: create/check the key in Google AI Studio.
- `429`: provider quota/rate limit reached; wait and retry or check your provider account.
- Model unavailable: set `GEMINI_MODEL` in `.env` to a model currently enabled for your Gemini API account.

## For an NCSC demonstration
Use real leaf photographs and show the full response. Explain that the model provides preliminary visual screening, not confirmed diagnosis. Do not describe the AI as a certified plant pathologist.
