# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## End-to-end tests (Playwright)

```sh
npm run test:e2e                              # everything: desktop, tablet and phone
npm run test:e2e -- crud --project=desktop    # one spec file at one screen size
npm run test:e2e -- --ui                      # pick, run and debug tests visually
```

The run builds the app and serves it on port 4174. API calls are answered by `e2e/mockApi.js` and other hosts are blocked, so no server, database or Google sign-in is needed. The tests check the client only, not the real API.

Tests use the installed Microsoft Edge. To use Chromium instead, run `npx playwright install chromium` and set `PW_CHANNEL=chromium`.

- `smoke.spec.js`: every page renders, plus the main flows
- `auth.spec.js`: sign-in, sign-out and expired sessions
- `wakeup.spec.js`: the "server is waking up" message and automatic retries
- `crud.spec.js`: creating, editing, deleting, searching and save errors

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript and enable type-aware lint rules. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
