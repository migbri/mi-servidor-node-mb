import express from 'express';

import { lookupRaeTerm, RaeLookupError } from './raeClient.js';

const app = express();
const port = Number.parseInt(process.env.PORT ?? '3000', 10);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/rae/:word', async (req, res, next) => {
  try {
    const result = await lookupRaeTerm(req.params.word);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Ruta no encontrada.',
    example: '/api/rae/casa',
  });
});

app.use((error, _req, res, _next) => {
  if (error instanceof RaeLookupError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, () => {
    console.log(`API RAE escuchando en http://localhost:${port}`);
  });
}

export default app;
