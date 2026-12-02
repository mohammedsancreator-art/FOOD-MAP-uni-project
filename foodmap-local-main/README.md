# FoodMap

**Project author:** Sourour Ibn Elhadj


Restaurant ordering site: customers browse menus (itemised dishes and/or menu photos), build a cart and send the order
to the restaurant's own **WhatsApp** number.

- **Frontend:** static React SPA (TanStack Router, Tailwind) built to `dist/client`.
- **Backend:** one Netlify Function (`netlify/functions/api.mts`) storing everything in **Netlify Blobs** — no external database.
- **Login:** customers enter a valid phone number (no SMS/OTP), then name + delivery location (saved in their browser).
- **Admin:** `/admin`, password = `ADMIN_PASSWORD` env var (checked on the server).

See `DEPLOY-AR.md` for deployment (Arabic), and `STUDENT-GUIDE-TN.md` for a student-friendly explanation in Tunisian Arabic.

```bash
npm install
npm run dev      # local mode: data stored in this browser (no API)
npm test
npm run build    # -> dist/client
npx netlify dev  # optional: run with the real API locally
```

If no API is detected (local dev, or static-only hosting) the app falls back to browser storage and the dev admin
password `123456`.

the admin password : sourour123
