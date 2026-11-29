# API starter map

Base URL: `http://localhost:5000/api`

| Method | Endpoint | Purpose | Phase |
|---|---|---|---|
| GET | `/health` | API status | 1 |
| POST | `/auth/register` | Customer registration | 2 |
| POST | `/auth/login` | Login | 2 |
| GET | `/products` | Product listing | 2 |
| GET | `/products/:id` | Product details | 2 |
| POST | `/cart/items` | Add cart item | 2 |
| POST | `/orders` | Place order | 2 |
| GET | `/admin/dashboard` | Admin summary | 3 |
| GET/POST | `/vendor/products` | Vendor catalogue | 3 |

Only `/health` is implemented in Phase 1. Other endpoints are planned, not falsely exposed as working APIs.
