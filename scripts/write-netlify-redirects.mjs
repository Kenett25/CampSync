import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const dist = resolve('dist');
await mkdir(dist, { recursive: true });

const configuredOrigin = process.env.CAMPSYNC_API_ORIGIN?.trim();
const redirects = [];

if (configuredOrigin) {
  const api = new URL(configuredOrigin);
  if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash) {
    throw new Error('CAMPSYNC_API_ORIGIN debe ser un origen HTTPS sin credenciales, ruta ni parámetros.');
  }
  const origin = api.origin.replace(/\/$/, '');
  redirects.push(
    `/api/* ${origin}/api/:splat 200!`,
    `/webhooks/* ${origin}/webhooks/:splat 200!`,
  );
} else {
  console.warn('CAMPSYNC_API_ORIGIN no está configurado; el sitio se publicará sin conexión a la API.');
}

redirects.push('/* /index.html 200');
await writeFile(resolve(dist, '_redirects'), `${redirects.join('\n')}\n`, 'utf8');
