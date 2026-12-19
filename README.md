# Pooja Matchings

An installable phone app (PWA) for keeping track of supplier bills at the shop.

- **Add a bill:** open the app → **Add bill** → take a photo. It is saved as *Unpaid*, dated today. Nothing else is required.
- **Mark paid / unpaid:** one tap on the bill. Tap **Undo** if it was a mistake.
- Supplier, amount, date, bill number and notes are optional and can be filled in later. The **No amount** tab lists bills that still need an amount.

Built with Next.js (App Router), Neon Postgres for the data, Cloudinary for the photos, and a PIN login. Hosted on Vercel.

## Set up

1. **Neon** – create a project and copy its connection string.
2. **Cloudinary** – note the Cloud name, API key and API secret (Dashboard → Settings → API Keys).
3. Create a file named `.env` in the project folder with these values:

   | Variable | What it is |
   | --- | --- |
   | `DATABASE_URL` | Neon connection string |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary account |
   | `APP_PIN` | The PIN used to open the app (6+ characters) |
   | `AUTH_SECRET` | Long random text that signs the login cookie |

4. Run it:

   ```bash
   npm install
   npm run dev      # http://localhost:3000
   ```

The database tables are created automatically the first time the app talks to Neon.

## Deploy to Vercel

Import the GitHub repo in Vercel, add the same five variables under **Settings → Environment Variables**, and deploy. Then open the Vercel URL on the phone, log in, and use Chrome's menu → **Install app / Add to Home screen**.

## Notes

- Bill photos are uploaded to Cloudinary as `authenticated` images, so they can only be opened through signed links the app gives out after login. The bills show bank details, so keep it that way.
- The `Bills/` folder holds the original photos for reference only and is git-ignored.
- Never commit `.env` or `.env.example` – both are git-ignored because they hold real passwords.
