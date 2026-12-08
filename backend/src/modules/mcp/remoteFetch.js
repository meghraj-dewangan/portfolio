/**
 * Downloads a file from a web address given by an AI app. Only public HTTPS
 * servers can be reached, so it cannot be used to look inside the host's network.
 */
import dns from 'node:dns';
import https from 'node:https';
import net from 'node:net';
import { ApiError } from '../../utils/ApiError.js';

const blocked = new net.BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(address, prefix, 'ipv4');
// IPv4-mapped addresses (::ffff:10.0.0.1) are matched against the rules above
for (const [address, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['2001::', 23],
  ['2001:db8::', 32], ['2002::', 16], ['5f00::', 16], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10],
  ['ff00::', 8],
]) blocked.addSubnet(address, prefix, 'ipv6');

export const isPublicAddress = (address) => {
  const family = net.isIP(address);
  return family !== 0 && !blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
};

const refused = (message) => new ApiError(422, message, { code: 'BAD_URL' });

// checked at the moment of connecting, so a name cannot change address in between
function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || !addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(refused('That address is not a public web server'));
    }
    return options.all ? callback(null, addresses) : callback(null, addresses[0].address, addresses[0].family);
  });
}

export function parseRemoteUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw refused('Enter a full https:// address');
  }
  if (url.protocol !== 'https:' || url.username || url.password) throw refused('Only https:// addresses are allowed');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublicAddress(host)) throw refused('That address is not a public web server');
  return url;
}

// async, so that a refused address is always a rejected promise and never a throw inside a callback
async function download(value, maxBytes, redirects) {
  const url = parseRemoteUrl(value);
  return new Promise((resolve, reject) => {
    const request = https.get(url, { lookup: publicLookup, signal: AbortSignal.timeout(20_000) }, (response) => {
      const { statusCode, headers } = response;
      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        response.resume();
        if (redirects >= 3) return reject(refused('Too many redirects'));
        // a malformed Location throws here too
        const next = async () => download(new URL(headers.location, url).href, maxBytes, redirects + 1);
        return resolve(next().catch((error) => Promise.reject(error instanceof ApiError ? error : refused('Bad redirect'))));
      }
      if (statusCode !== 200) {
        response.resume();
        return reject(refused(`The file could not be downloaded (status ${statusCode})`));
      }
      const chunks = [];
      let size = 0;
      response.on('data', (chunk) => {
        size += chunk.length;
        if (size > maxBytes) request.destroy(new ApiError(413, 'That file is larger than the upload limit'));
        else chunks.push(chunk);
      });
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
      return undefined;
    });
    request.on('error', (error) =>
      reject(error instanceof ApiError ? error : refused('The file could not be downloaded from that address')),
    );
  });
}

/** An object, so tests can stand in for the network. */
export const remote = { fetch: (url, maxBytes) => download(url, maxBytes, 0) };
