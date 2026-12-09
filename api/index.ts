import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from '../server/app.ts';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const urlObj = new URL(req.url || '/api', 'http://localhost');
  const pathParam = urlObj.searchParams.get('__path');

  if (pathParam !== null) {
    urlObj.searchParams.delete('__path');
    const qs = urlObj.searchParams.toString();
    if (urlObj.pathname === '/api' || urlObj.pathname === '/api/' || urlObj.pathname === '/') {
      const cleanPath = pathParam.replace(/^\/+/, '');
      req.url = `/api/${cleanPath}${qs ? `?${qs}` : ''}`;
    } else {
      req.url = `${urlObj.pathname}${qs ? `?${qs}` : ''}`;
    }
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
