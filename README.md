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

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Petrol pump finder

The map uses the Google Maps JavaScript API and Places API (New) text search to find Indian Oil and BPCL petrol pumps. Create a Google Maps API key with billing enabled and the Maps JavaScript API, Places API, and Places API (New) enabled, then add it to `.env.local`:

```env
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your-restricted-browser-key
```

Restrict the key to your application’s website/referrers and the required APIs. Restart the development server after adding the key. The browser also needs location permission, and geolocation requires HTTPS outside localhost.

The finder requests nearby results once within 20 km, then filters those results locally for the selected 1, 2, 5, 10, 15, or 20 km radius. Exact pump coverage and data quality depend on Google Places results; this finder does not yet use a dedicated Indian Oil or BPCL station feed.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
