# Prices: research and plan (Dec 23rd, 2026). Not built yet.

## Where we are
- 501 of 2,715 visible products have a store price (947 offers, 62 stores). 2024 or newer: 177 of 323.
- Prices are typed-in snapshots with one `priceCheckedAt` per product. No history, no stock status.

## What we can read
- Up to 3 product pages tried per store: 47 of 62 stores gave a price (JSON-LD or meta tags). Those hold 885 of 947 offers.
- Failed: Best Buy (timeout), Amazon (503), Newegg, B&H, Monoprice, Sweetwater (403), Walmart, Target, Klipsch (no readable price). Fluance's robots.txt says no.
- Shopify stores answer 429 after about 3 quick requests from this box. Space requests out, one store at a time.
- Shopify `/products.json` lists whole catalogs. 16 stores (9 cut short by rate limits) loosely matched 507 of our products, 195 of them unpriced.
- About half of a 22-row sample of those 195 were the WRONG model (PB-1000 vs PB-1000 Pro, Bravia 7 vs Bravia 7 II). Never match on "title contains model": need exact SKU/GTIN or a review step.

## Official feeds (read on Dec 23rd, 2026)
- Amazon Creators API: Associates account plus 10 qualifying sales in the last 30 days. Prices may only be shown from the API. A summary of the policies says at most 24h caching and no price tracking or alerts: read the license before using it.
- Best Buy API: free key (company email), 50,000 calls/day, 5/s, cache at most 72h, logo and attribution. Terms bar pricing use for other retailers: ask them about comparison first.
- eBay Browse API: Partner Network approval, about 10 business days, not guaranteed.
- DataForSEO Google Shopping: $0.001 per lookup (standard queue). Resells scraped Google results; Google has sued a similar company (SerpApi).
- Affiliate programs exist for Audio Advice, World Wide Stereo, SVS (about 3 to 7%) and Crutchfield (has a product feed). Rates come from directories; confirm on signup.

## Plan
1. Refresh: `offers` and `priceHistory` tables, a scheduled job, one reader for JSON-LD and one for Shopify, stock status, sanity checks.
2. Coverage: store catalogs matched by SKU/GTIN with an admin review list.
3. Deals: compare with our own history, never with the store's "was" price.
4. History chart, target-price emails, build total alerts.
5. Big stores: affiliate programs and official APIs.
