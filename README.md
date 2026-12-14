This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The landing page is in `src/app/page.tsx`. Open `/bills` to try the Host and Participant demo profiles. Demo bills are stored in the current browser.

## Google sign-in

Copy `.env.example` to `.env.local` if you have no local environment file. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the Supabase project. For a project using legacy keys, set `NEXT_PUBLIC_SUPABASE_ANON_KEY` instead of the publishable key.

Enable Google in Supabase Auth and add the app's `/auth/callback` URL to Supabase Redirect URLs, for example `http://localhost:3000/auth/callback`. Use the Supabase-provided Google redirect URI in the Google OAuth configuration. [Supabase Google Auth setup](https://supabase.com/docs/guides/auth/social-login/auth-google).

Invitations return to `/join/[code]` after sign-in. Google sign-in supplies an identity for the local bill demo, so participants need to open the invitation in another tab of the same browser to access a bill created there.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
