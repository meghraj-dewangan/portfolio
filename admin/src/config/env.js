const read = import.meta.env;

export const env = Object.freeze({
  appName: read.VITE_APP_NAME || 'My Portfolio',
  apiUrl: (read.VITE_API_URL || '/api/v1').replace(/\/+$/, ''),
  apiTimeout: Number(read.VITE_API_TIMEOUT) || 15000,
  maxFileSizeMb: Number(read.VITE_MAX_FILE_SIZE_MB) || 5,
  siteUrl: (read.VITE_SITE_URL || 'http://localhost:5173').replace(/\/+$/, ''),
});
