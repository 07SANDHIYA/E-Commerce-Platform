import 'dotenv/config';
import { app } from './app.js';
import { connectDatabase } from './config/database.js';

const port = Number(process.env.PORT ?? 4000);

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI must be configured before starting the API.');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  await connectDatabase(uri);
  app.listen(port, () => console.info(`Commerce API listening on port ${port}`));
}

if (process.env.NODE_ENV !== 'test') {
  start().catch((error: unknown) => {
    console.error('Unable to start the commerce API:', error);
    process.exitCode = 1;
  });
}
