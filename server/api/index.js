// Vercel serves this function. The Nest app is compiled to dist/ by `npm run build` first.
export { handler as default } from '../dist/serverless.js';
