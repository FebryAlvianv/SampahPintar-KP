# Supabase setup

## 1. Create a project

Create a Supabase project and open **SQL Editor**. Run `schema.sql`.

## 2. Configure the web app

In the project settings, copy the Project URL and the publishable/anon key. Copy
`.env.example` to `.env` in the project root and fill in:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Restart the Vite server after changing `.env`. Never put a `service_role` or
secret key in a `VITE_` variable or in browser code.

## 3. Create and assign the first admin

Register the first account using the **Pengguna Umum** form and verify its email
if email confirmation is enabled. In the SQL Editor, replace the address and run:

```sql
update public.profiles
set role = 'admin'
where email = lower('your-real-email@example.com');
```

Sign out and sign back in to load the new role. The admin can then promote
registered accounts to `petugas` in the **Kelola Akun** page.

Create the three real staff accounts through the user registration form using
email addresses the staff can access, then promote them in **Kelola Akun**.
The previous hard-coded demo passwords are not used by Supabase.

## 4. Email confirmation

For real use, leave email confirmation enabled and configure SMTP in Supabase
Authentication settings. Accounts need access to their inbox to verify and reset
their passwords. For a classroom test only, email confirmation can be disabled
in Supabase Auth settings.

## 5. Notifications

The staff page receives real-time database updates while it is open and can show
a browser notification after permission is granted. Background push delivery
when the page is closed requires an additional push service or Edge Function.

## 6. Google sign-in

1. In Google Cloud Console, create an OAuth client ID for a **Web application**.
2. Add `http://localhost:3000` to the Google client's **Authorized JavaScript origins**.
   Add this URI to **Authorized redirect URIs**:
   `https://zbmgrvszqoohgpqasldx.supabase.co/auth/v1/callback`
3. In Supabase, open **Authentication → Providers → Google**, enable Google, and
   enter the Google client ID and client secret there. Do not put the client
   secret in `.env` or frontend code.
4. In Supabase **Authentication → URL Configuration**, set the Site URL to
   `http://localhost:3000` and add `http://localhost:3000/masuk` to the allowed
   redirect URLs. Add the deployed site's origin and `/masuk` URL before
   production use.

The login page now offers Google for both user and staff flows. New Google
accounts receive the default `umum` role; an admin must promote staff accounts
in **Kelola Akun**.
