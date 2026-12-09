import { app, ensureSchemaOnce } from './app.ts';
import { testDatabaseConnection } from './db.ts';

const PORT = Number(process.env.PORT || 3001);

async function startServer() {
  await testDatabaseConnection();
  await ensureSchemaOnce();
  app.listen(PORT, () => {
    console.log(
      `PeerGrid API listening on http://localhost:${PORT} (Neon PostgreSQL connected, auto-seed disabled)`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start PeerGrid API server:', err);
  process.exit(1);
});
