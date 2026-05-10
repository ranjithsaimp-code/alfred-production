# Alfred Production Foundation

Alfred is a private mobile-first CEO assistant for construction operations, Norven supervision, personal tasks, follow-ups, and founder guidance.

## Structure

```text
alfred-production/
  api/              Vercel serverless backend
  mobile/           Expo React Native mobile app
  supabase/         Database schema and policies
```

## Deploy Backend On Vercel

1. Create a Supabase project.
2. Run `supabase/schema.sql` in Supabase SQL editor.
3. Deploy this `alfred-production` folder to Vercel.
4. Add Vercel environment variables from `.env.example`.

## Run Mobile App

```bash
cd mobile
npm install
npx expo start
```

Set mobile env values in `mobile/.env.example`.

## Current MVP Workflows

- Morning command brief
- Task capture
- Permanent memory capture
- Hermes-style memory evolution foundation
- WhatsApp draft creation
- WATI connector endpoint
- Sarvam connector endpoint
- Follow-up tracking
- Norven/founder guidance
- OpenAI-backed Alfred chat through Vercel API

## Next Integrations

1. Real auth with Supabase Auth.
2. WATI send/reply webhooks.
3. Norven task/decision sync.
4. Scheduled morning/evening brief jobs.
5. Push notifications.
