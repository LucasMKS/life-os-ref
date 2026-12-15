import { preview } from 'vite';

// Keep the local preview in the runner process, including on Windows.
export default async function setup() {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4176, strictPort: true } });
  return () => server.close();
}
