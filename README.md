# Kayseri MOBESE API

A Node.js service that provides a proxy layer for accessing Kayseri camera/live-stream sources. The project uses browser automation to handle pages that require a browser-like session.

## Tech Stack
- Node.js 18+
- Express
- Puppeteer
- puppeteer-extra
- Stealth plugin
- CORS

## Run Locally
```bash
npm install
npm start
```

For development:
```bash
npm run dev
```

The service starts from `server.js`. Check the source for the available routes and expected query parameters.

## Important
Use this project only with streams and services you are authorized to access. Availability of upstream camera pages may change, and automated access can be affected by third-party protections.
