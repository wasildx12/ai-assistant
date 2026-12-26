# StudyMate setup

You need: a free Supabase account, a Google account, a Gemini API key (free tier available) and Node.js 20+.

## 1. Supabase project
1. Create a project at supabase.com.
2. Project Settings > API Keys: copy the publishable (or anon) key. Copy the project URL too.
3. Paste both into `public/config.js`.

## 2. AI assistant
1. Get a key at https://aistudio.google.com/apikey.
2. In this folder run:

       npx supabase login
       npx supabase link --project-ref YOUR-PROJECT-REF
       npx supabase secrets set GEMINI_API_KEY=your-key
       npx supabase functions deploy ai

Never put the Gemini key in `config.js` or any file in `public`.

## 3. Publish the site
Drag the `public` folder onto https://app.netlify.com/drop and copy the address you get.
(For local testing: `cd public`, then `python -m http.server 3000`. Opening the file by double-click will not work.)

In Supabase > Authentication > URL Configuration:
- Site URL: your Netlify address
- Redirect URLs: your Netlify address and `http://localhost:3000/`

## 4. Continue with Google
1. In console.cloud.google.com create a project and open **Google Auth Platform**.
2. Fill in Branding (app name, support email). Under Audience choose External, and publish the app when ready (while in Testing, only added test users can sign in).
3. Clients > Create client > **Web application**.
   - Authorized JavaScript origins: your Netlify address (no trailing slash) and `http://localhost:3000`
   - Authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
4. Copy the Client ID and Client Secret.
5. Supabase > Authentication > Sign In / Providers > Google: enable, paste both, save.

## Common errors
- `redirect_uri_mismatch`: the redirect URI in step 4.3 is not exactly the Supabase callback.
- `provider is not enabled`: step 4.5 is missing.
- Google returns you to the wrong page: check the URL Configuration in step 3.
- AI fails: Supabase > Edge Functions > ai > Logs. Usually a wrong key or the free limit. To use a lighter model: `npx supabase secrets set AI_MODEL=gemini-3.5-flash-lite`. If only "Search the web" fails, your plan may not include search.

## Limits to know
- Documents, chats and scores are saved in the browser only, not in the database.
- There is no per-user AI limit yet, so anyone who signs up can use up your quota. On the free tier Google may use what is sent to improve its products, so do not upload private documents.
