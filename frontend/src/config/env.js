const read = import.meta.env;

export const env = Object.freeze({
  appName: read.VITE_APP_NAME || 'My Portfolio',
  appDescription: read.VITE_APP_DESCRIPTION || 'Projects, skills and experience.',
  apiUrl: (read.VITE_API_URL || '/api/v1').replace(/\/+$/, ''),
  apiTimeout: Number(read.VITE_API_TIMEOUT) || 15000,
});

export const resumeUrl = `${env.apiUrl}/resume/download`;
