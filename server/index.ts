import express from 'express';
import { join } from 'node:path';
import { apiRouter } from './routes.js';

const HOST = '127.0.0.1';
const PORT = 3848;

const app = express();
const publicDir = join(process.cwd(), 'public');

app.use(express.json());
app.use('/api', apiRouter);
app.use(express.static(publicDir));

app.get('*', (_req, res) => {
  res.sendFile(join(publicDir, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`PII encryption UI: http://${HOST}:${PORT}`);
  console.log('Local development only — do not expose this port publicly.');
});
