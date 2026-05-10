# Alfred Setup Checklist

## 1. Supabase

1. Create a new Supabase project.
2. Open SQL Editor.
3. Run `supabase/schema.sql`.
4. Run `supabase/seed.sql`.
5. Copy this seeded profile id:

```text
00000000-0000-0000-0000-000000000001
```

Use it as `ALFRED_OWNER_ID` for Vercel and `EXPO_PUBLIC_ALFRED_USER_ID` for Expo.

## 2. Vercel Backend

Deploy the `alfred-production` folder to Vercel.

Add environment variables:

```text
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ALFRED_OWNER_ID=00000000-0000-0000-0000-000000000001
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
SARVAM_API_KEY=
WATI_API_URL=
WATI_API_KEY=
```

Test:

```text
https://your-vercel-app.vercel.app/api/health
```

## 3. Expo Mobile

Create `mobile/.env`:

```text
EXPO_PUBLIC_ALFRED_API_URL=https://your-vercel-app.vercel.app
EXPO_PUBLIC_ALFRED_USER_ID=00000000-0000-0000-0000-000000000001
```

Run:

```bash
cd mobile
npm install
npx expo start
```

## 4. Real Production Hardening

Before outside use:

- Replace temporary owner id header with Supabase Auth JWT validation.
- Add WATI webhook signature verification.
- Add Norven sync token verification.
- Add scheduled briefing cron route.
- Add push notifications.

## 5. Install On Phone

After Vercel redeploys, open the project URL on your phone:

```text
https://alfred-production-f3cu.vercel.app
```

On iPhone Safari:

1. Tap Share.
2. Tap Add to Home Screen.
3. Name it Alfred.

On Android Chrome:

1. Tap menu.
2. Tap Add to Home screen or Install app.
