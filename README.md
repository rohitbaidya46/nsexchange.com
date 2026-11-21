# VoiceFree: Free Text to Speech & Translator

A creator-focused AI text-to-speech and translation studio built for YouTube videos, Instagram Reels, and Shorts in **Hindi**, **English**, and **Hinglish**.

> **Free to start.** Browser Web Speech voices and LibreTranslate work with zero API keys. Premium voices use your own API key configured strictly on the server and may cost money after the provider's free limit.

---

## Features

- **Script Studio**: Paste Hindi Devanagari, English, or Hinglish scripts with live character count, word count, estimated duration, and automatic `> 5,000` character splitting & audio merging.
- **Side-by-Side Translator**: Translate between Hindi, English, and 50+ languages using free/self-hosted **LibreTranslate** by default or optional **Google Translate API**.
- **Auto Clean-Up**: Converts numbers into Hindi or English words (e.g., `64,000` -> `चौंसठ हज़ार`, `$64,000` -> `चौंसठ हज़ार डॉलर`), strips emojis, and normalizes pauses after `।`, `.`, `,`, `?`, `!`.
- **Voice Selection & Previews**: Male and female voices for `hi-IN`, `en-IN`, `en-US`, and 50+ languages, with instant **Preview** buttons.
- **Voice Controls**: Speed (`0.7x`–`1.5x`), pitch (`-10` to `+10` st), sentence pause (`200ms`–`1500ms`), style (`Calm`, `Energetic`, `News`), stability, and `MP3` / `WAV` export.
- **Free-First Browser Capture**: Default browser `speechSynthesis` engine with optional tab-audio WAV capture, plus optional server providers (**Google Cloud TTS**, **Azure Speech**, **OpenAI TTS**, **ElevenLabs**, **Gemini AI Voice**).
- **History & Script Library**: Persistent SQLite storage for generated voiceovers (play, download, rename, delete, regenerate) and reusable snippets like your `"97% Follow Outro"`.
- **Auth & Daily Quota**: Guest mode (`5,000 chars/day`) and Email + Password accounts (`25,000 chars/day`) with a live quota progress bar.

---

## Step-by-Step Local Setup

### Prerequisites
- **Node.js 22+** (uses native `node:sqlite` and TypeScript execution)
- **npm**

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (or export variables in your shell):
```bash
cp .env.example .env
```

### 3. Run in Development
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Run Tests, Typecheck & Production Build
```bash
npm test
npm run lint
npm run build
npm start
```

---

## Environment Variables

All API keys are kept **only on the server** in environment variables and are never sent to the browser.

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Server port (defaults to `3000`) |
| `SESSION_SECRET` | Recommended | Random 32+ char secret for signing Bearer auth tokens |
| `GUEST_DAILY_LIMIT` | No | Daily free character limit for guests (default `5000`) |
| `USER_DAILY_LIMIT` | No | Daily free character limit for signed-in users (default `25000`) |
| `LIBRETRANSLATE_URL` | No | LibreTranslate endpoint (default `https://libretranslate.com/translate`) |
| `LIBRETRANSLATE_API_KEY` | No | Optional LibreTranslate API key if your instance requires one |
| `GOOGLE_TRANSLATE_API_KEY` | Optional | Google Cloud Translation v2 API key |
| `GOOGLE_TTS_API_KEY` | Optional | Google Cloud Text-to-Speech API key (`hi-IN`, `en-IN` Neural2) |
| `AZURE_SPEECH_KEY` | Optional | Azure Cognitive Services Speech key |
| `AZURE_SPEECH_REGION` | Optional | Azure Speech region (e.g. `centralindia`, `eastus`) |
| `OPENAI_API_KEY` | Optional | OpenAI API key for `gpt-4o-mini-tts` |
| `ELEVENLABS_API_KEY` | Optional | ElevenLabs API key for `eleven_multilingual_v2` |
| `GEMINI_API_KEY` | Optional | Gemini API key for `gemini-3.8-flash-lite-tts` |
| `SUPABASE_URL` | Vercel/Cloud | Supabase project URL (when deploying serverless on Vercel) |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel/Cloud | Supabase service role key (server-side only) |

---

## How to Get Each Optional API Key

1. **Google Cloud Text-to-Speech & Google Translate**:
   - Open [Google Cloud Console](https://console.cloud.google.com/).
   - Create or select a project, then enable **Cloud Text-to-Speech API** (and optionally **Cloud Translation API**).
   - Go to **APIs & Services -> Credentials -> Create Credentials -> API Key**.
   - Restrict the key to the Text-to-Speech / Translation APIs and set `GOOGLE_TTS_API_KEY` (and `GOOGLE_TRANSLATE_API_KEY`) on the server.
2. **Azure Speech (`hi-IN-SwaraNeural`, `hi-IN-MadhurNeural`)**:
   - Open [Azure Portal](https://portal.azure.com/) -> **Create a resource -> Speech**.
   - Select a region close to your users (e.g. `Central India` -> `centralindia`).
   - Copy **Key 1** into `AZURE_SPEECH_KEY` and the region slug into `AZURE_SPEECH_REGION`.
3. **OpenAI TTS (`gpt-4o-mini-tts`)**:
   - Go to [OpenAI Platform](https://platform.openai.com/api-keys).
   - Click **Create new secret key** and store it in `OPENAI_API_KEY`.
4. **ElevenLabs (`eleven_multilingual_v2`)**:
   - Sign in at [ElevenLabs](https://elevenlabs.io/), click your profile icon -> **Profile + API key**.
   - Copy your API key into `ELEVENLABS_API_KEY`.
5. **LibreTranslate (Free / Self-Hosted)**:
   - Run locally with Docker: `docker run -ti --rm -p 5000:5000 libretranslate/libretranslate` and set `LIBRETRANSLATE_URL=http://localhost:5000/translate`.

---

## Deploying Free on Vercel (Frontend + API) with Supabase (Database)

Because Vercel serverless functions have an ephemeral local filesystem, pair Vercel with **Supabase** (Postgres + Storage) for persistent accounts, history, library snippets, and MP3/WAV files:

### 1. Create a Free Supabase Project
1. Sign in at [Supabase](https://supabase.com/) and create a new free project.
2. Open **SQL Editor** and create the persistent tables:
   ```sql
   create table if not exists users (
     id uuid primary key default gen_random_uuid(),
     email text unique not null,
     password_hash text not null,
     created_at timestamptz not null default now()
   );

   create table if not exists voiceovers (
     id uuid primary key default gen_random_uuid(),
     owner_key text not null,
     title text not null,
     script text not null,
     cleaned_script text not null,
     language text not null,
     provider text not null,
     voice_id text not null,
     voice_label text not null,
     format text not null,
     speed real not null,
     pitch real not null,
     pause_ms int not null,
     style text not null,
     char_count int not null,
     duration_sec int not null,
     chunks_count int not null,
     audio_url text,
     created_at timestamptz not null default now()
   );

   create table if not exists snippets (
     id uuid primary key default gen_random_uuid(),
     owner_key text not null,
     title text not null,
     category text not null,
     content text not null,
     created_at timestamptz not null default now()
   );
   ```
3. In **Storage**, create a private bucket named `voiceovers` for storing generated MP3/WAV files.
4. Copy **Project URL** (`SUPABASE_URL`) and **Service Role Key** (`SUPABASE_SERVICE_ROLE_KEY`) from **Project Settings -> API**.

### 2. Deploy to Vercel
1. Push this repository to GitHub.
2. In [Vercel](https://vercel.com/), click **Add New -> Project** and import your GitHub repo.
3. Configure Build & Output:
   - Framework Preset: **Vite** (with `/api/*.ts` serverless functions or Express adapter)
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Add your server environment variables (`SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, plus any optional TTS keys) in **Vercel -> Project Settings -> Environment Variables**.
5. Click **Deploy**.

### Alternative: One-Click Persistent SQLite Hosting on Render
If you want to run this exact `server.ts` + SQLite + local audio disk with zero database changes:
1. Create a **New Web Service** on [Render](https://render.com/) connected to your GitHub repo.
2. Build Command: `npm install && npm run build`
3. Start Command: `npm start`
4. Add your environment variables in the Render dashboard (and optionally attach a persistent disk mounted at `/opt/render/project/src/data`).
