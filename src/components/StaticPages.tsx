import React from 'react';

export const AboutPage: React.FC<{ onGoHome: () => void }> = ({ onGoHome }) => (
  <article className="max-w-3xl space-y-6">
    <header>
      <h1 className="text-2xl sm:text-3xl font-bold text-white">About VoiceFree</h1>
      <p className="text-sm text-[#848E9C] mt-2">
        Built for YouTube creators, Instagram Reels narrators, and Shorts editors working across Hindi, English, and Hinglish.
      </p>
    </header>

    <section className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-6 space-y-3 text-sm text-[#B7BDC6] leading-relaxed">
      <h2 className="text-base font-semibold text-white">Free-First Architecture</h2>
      <p>
        VoiceFree starts 100% free using your browser&apos;s native Web Speech synthesis engine and LibreTranslate so you can draft, clean up, translate, and preview scripts with zero API keys.
      </p>
      <p>
        When you need studio-grade neural voices or high-volume MP3/WAV exports, you can connect your own server-side keys for Google Cloud Text-to-Speech, Azure Speech, OpenAI TTS, ElevenLabs, or Gemini AI Voice.
      </p>
    </section>

    <section className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-6 space-y-3 text-sm text-[#B7BDC6] leading-relaxed">
      <h2 className="text-base font-semibold text-white">Creator-Specific Workflow</h2>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Automatic Hindi number-to-words conversion (64,000 becomes चौंसठ हज़ार) for accurate Indian narration.</li>
        <li>Emoji removal and natural sentence pause insertion after ।, ., ?, !, and commas.</li>
        <li>Long scripts over 5,000 characters are automatically split at sentence boundaries and merged into one audio file.</li>
        <li>Reusable Script Library for intros, disclaimers, and your signature follow/subscribe outros.</li>
      </ul>
    </section>

    <button
      type="button"
      onClick={onGoHome}
      className="rounded-xl bg-[#F0B90B] hover:bg-[#d9a70a] text-[#0B0E11] font-bold px-5 py-2.5 text-sm cursor-pointer"
    >
      Back to Studio
    </button>
  </article>
);

export const PrivacyPage: React.FC = () => (
  <article className="max-w-3xl space-y-6">
    <header>
      <h1 className="text-2xl sm:text-3xl font-bold text-white">Privacy Policy</h1>
      <p className="text-sm text-[#848E9C] mt-2">Last updated: November 2026</p>
    </header>

    <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-6 space-y-4 text-sm text-[#B7BDC6] leading-relaxed">
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">1. Data We Store</h2>
        <p>
          VoiceFree stores your account email (if registered), hashed password (via scrypt), saved script library snippets, voiceover history metadata, and generated audio files in the application&apos;s SQLite database and server storage directory.
        </p>
      </section>
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">2. API Keys &amp; Third-Party Providers</h2>
        <p>
          Optional TTS and translation API keys are stored strictly on the server in environment variables and are never exposed to the browser. When you select a third-party provider (Google Cloud, Azure, OpenAI, ElevenLabs, Gemini, or LibreTranslate), the script text you submit is sent to that provider solely to synthesize audio or translate text.
        </p>
      </section>
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">3. Browser Free Voices</h2>
        <p>
          When using the default Browser Web Speech option, speech synthesis runs locally inside your browser and no API key is transmitted.
        </p>
      </section>
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">4. Deletion</h2>
        <p>
          You can delete any saved voiceover or script snippet directly from the History or Library pages at any time, which permanently removes the record and associated audio file.
        </p>
      </section>
    </div>
  </article>
);

export const TermsPage: React.FC = () => (
  <article className="max-w-3xl space-y-6">
    <header>
      <h1 className="text-2xl sm:text-3xl font-bold text-white">Terms of Service</h1>
      <p className="text-sm text-[#848E9C] mt-2">Last updated: November 2026</p>
    </header>

    <div className="rounded-2xl bg-[#181A20] border border-[#2B3139] p-6 space-y-4 text-sm text-[#B7BDC6] leading-relaxed">
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">1. Acceptable Use</h2>
        <p>
          You are responsible for all scripts, translations, and audio generated using VoiceFree. Do not use the tool to impersonate individuals without consent, generate deceptive financial guarantees, or violate applicable laws.
        </p>
      </section>
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">2. Free Tier &amp; Bring-Your-Own-Key Pricing</h2>
        <p>
          Free to start. Browser Web Speech and guest quotas are provided subject to daily character limits. Premium voices use your own API key and may cost money after the provider&apos;s free limit according to that provider&apos;s billing terms.
        </p>
      </section>
      <section className="space-y-1.5">
        <h2 className="text-base font-semibold text-white">3. Commercial Content Rights</h2>
        <p>
          Subject to your chosen TTS provider&apos;s terms of service, you may use generated voiceovers in YouTube videos, Instagram Reels, Shorts, podcasts, and educational content.
        </p>
      </section>
    </div>
  </article>
);
