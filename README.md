# MaganEU Control Center

React + Vite staff dashboard for the MaganEU front-office project. The app uses Supabase Auth and the project's RLS-protected tables. It is an integration-ready beta shell; calendar write actions and transcript decryption require protected server functions that are not yet deployed.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_ANON_KEY` to the Supabase project's publishable key.
3. Run `npm install`, then `npm run dev`.

The Supabase URL is the `MaganEU-Production` project (`haxejnlatqibofuthktz`). Only invited users can sign in; public signup should stay disabled.

## Netlify

Connect this folder as the site base directory. Build command: `npm run build`. Publish directory: `dist`. Set the three variables from `.env.example` in the site's environment settings and trigger a new deploy. `netlify.toml` supplies the SPA route fallback.

## Demo data and PHI / HIPAA

This prototype can be developed and demonstrated without a BAA when it uses fabricated data only and does not call real patients. Do not enter or transmit real patient information until a BAA is in effect with every vendor handling PHI, required HIPAA service tiers and settings are active, and the clinic's privacy/security owner approves the workflow. Supabase stores patient identifying fields in normal columns and clinical text in encrypted columns; encryption does not replace a BAA. Browser variables are public by design and must contain no server secrets.

## Current boundaries

- GitHub has not been connected or changed.
- The site has been created but not deployed.
- Calls, SMS, calendar sync, n8n workflows, and ElevenLabs webhooks are not live.
- Transcript viewing and calendar mutations fail closed until their authenticated Edge Functions are implemented.
- The clinic's public pages show differing closing times; confirm the approved schedule before publishing it to any agent.
