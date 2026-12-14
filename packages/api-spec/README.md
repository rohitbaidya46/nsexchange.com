# @ns/api-spec

The contract shared by the web and mobile apps.

| File | What |
| --- | --- |
| `src/types.ts` | Request/response models (TypeScript; the web app imports these directly) |
| `routes.mjs` | Every REST endpoint: method, path, tag, request and response model, auth/re-auth |
| `openapi.yaml` | **Generated** OpenAPI 3.1 from the two files above (`npm run api` at the root) |
| `asyncapi.yaml` | WebSocket channels and payloads |

- **Change the API:** edit `types.ts` and/or `routes.mjs`, then run `npm run api`. CI fails if `openapi.yaml` is stale or invalid.
- **Flutter client:** generate it with `openapi-generator-cli generate -i packages/api-spec/openapi.yaml -g dart-dio -o apps/mobile/packages/ns_api`.
- **When the backend publishes its own spec:** swap the direction. Generate `types.ts` from the backend's `openapi.yaml` with `openapi-typescript`.
