# Kayseri MOBESE API

A Node.js service providing a proxy layer for Kayseri camera/live-stream sources, using browser automation where a browser-like session is required.

## Tech Stack
- Node.js 18+
- Express and CORS
- Puppeteer, puppeteer-extra and stealth plugin

## Run Locally
```bash
npm install
npm start
```
Development mode: `npm run dev`.

The service starts from `server.js`. Check the source for available routes and parameters. Use only with streams and services you are authorized to access.
