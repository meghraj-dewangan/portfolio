import { fakeDrive } from './fakeDrive.js';

/** Stand-in for the `@googleapis/drive` package. Tokens starting with "revoked" are refused. */
export function fakeGoogle() {
  const shared = fakeDrive();

  class OAuth2 {
    constructor(clientId, clientSecret, redirectUri) {
      Object.assign(this, { clientId, clientSecret, redirectUri, credentials: {} });
    }

    setCredentials(credentials) {
      this.credentials = credentials;
    }

    generateAuthUrl({ state }) {
      const query = new URLSearchParams({ client_id: this.clientId, state, redirect_uri: this.redirectUri });
      return `https://accounts.example.test/auth?${query}`;
    }

    async getToken(code) {
      if (code === 'broken') throw new Error('invalid_grant');
      return { tokens: { refresh_token: `refresh-token-from-${code}` } };
    }
  }

  const drive = ({ auth }) => ({
    files: shared.drive.files,
    about: {
      get: async () => {
        if (auth.credentials.refresh_token.startsWith('revoked')) throw new Error('invalid_grant');
        return shared.drive.about.get();
      },
    },
  });

  return { auth: { OAuth2 }, drive, items: shared.items };
}
