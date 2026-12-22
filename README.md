# Commerce Platform

A responsive e-commerce application built with React, TypeScript, Express, and MongoDB. Payment flows are mock-only; the application must never request or store payment card details.

## Project structure

```text
client/   React + TypeScript storefront
server/   Express REST API and MongoDB integration
```

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- MongoDB local instance or MongoDB Atlas connection string

## Setup

1. Copy `server/.env.example` to `server/.env` and configure the values for your local environment.
2. Install dependencies from the project root with `npm install`.
3. Start the frontend and API with `npm run dev`.
4. With MongoDB running, load the demo catalog with `npm run seed --workspace server`.

The frontend runs on `http://localhost:5173`; the API runs on `http://localhost:4000`.
The Vite development server proxies `/api` requests to the Express API. If the API is offline, the homepage displays its bundled demo catalog.

## Available commands

- `npm run dev` — run the client and API in development mode.
- `npm run build` — build both workspaces.
- `npm test` — run workspace tests when available.

## API

- `GET /api/health` — service status.
- `GET /api/products` — product catalog with `q`, `category`, `brand`, `minPrice`, `maxPrice`, `minRating`, `sort`, `page`, and `limit` query parameters.
- `GET /api/products/:id` — active product details.
- `POST /api/auth/register` and `POST /api/auth/login` — create an account or start a session.
- `GET /api/auth/me` and `PATCH /api/auth/me` — read and update the signed-in profile with a bearer token.
- `/api/addresses` — authenticated address list, create, edit, and remove operations.
- `/api/cart` — authenticated cart read; add items with `POST /api/cart/items`, set quantity with `PATCH /api/cart/items/:productId`, and remove with `DELETE /api/cart/items/:productId`.
- `/api/orders` — authenticated order history and mock order placement; order details use `GET /api/orders/:orderNumber`.
- `/api/wishlist` — authenticated wishlist read, add, and remove operations.
- `/api/products/:productId/reviews` — public review listing and authenticated one-review-per-product submission.
- `npm run seed --workspace server` — idempotently add or update the demo catalog in MongoDB.

Product sorting accepts `popular`, `price-asc`, `price-desc`, and `rating`. Catalog responses include pagination metadata; product prices, discount percentages, and availability come from stored product data. Cart and order totals are recomputed from current product records, and order placement rechecks stock before creating a mock order.

Registration requires a name, email, and password of 10–128 characters. Passwords are stored as salted scrypt hashes. Session tokens expire after seven days; configure a private `JWT_SECRET` of at least 32 characters in `server/.env`.

## Security notes

- Keep real `.env` files untracked; never commit secrets.
- Checkout uses mock payment methods only. Do not collect card numbers, CVVs, or other real payment credentials.
- Product prices and order totals will be calculated by the API from trusted product records.

Signed-in users can manage their profile, delivery addresses, wishlist, cart, orders, and product reviews. Guests can browse and keep a local cart and wishlist; signing in syncs valid catalog items to the account. The checkout offers simulated payment choices and never asks for card details.

## Verification

- `npm run build --workspace server` type-checks and builds the API.
- `npm test --workspace server` runs the API, auth, and pricing tests.
- `npm run build --workspace client` type-checks and bundles the storefront.
