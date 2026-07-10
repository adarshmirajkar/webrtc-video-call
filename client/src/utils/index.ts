export function getWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = 'localhost';
  const port = '3000';
  
  return `${protocol}//${host}:${port}`;
}