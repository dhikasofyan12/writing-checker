import { createApp } from '../server/src/app.js'

// Vercel invokes this Express app as a serverless function.
// All existing /api routes and middleware remain in server/src/app.js.
const app = createApp()

export default app
