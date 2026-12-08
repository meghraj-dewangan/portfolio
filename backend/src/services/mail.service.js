import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../config/env.js';
import { config } from '../config/runtime.js';
import { Admin } from '../modules/auth/admin.model.js';
import { getSettingsDoc, siteNameOf } from '../modules/settings/settings.model.js';
import { logger } from '../utils/logger.js';
import { escapeHtml } from '../utils/text.js';

let client = null;
let clientKey = '';

/** Rebuilt whenever the key is changed in the admin panel. */
function resend() {
  const key = config('RESEND_API_KEY');
  if (!key) return null;
  if (key !== clientKey) {
    client = new Resend(key);
    clientKey = key;
  }
  return client;
}

let transport = null;
let transportKey = '';

function smtp() {
  const host = config('SMTP_HOST');
  const port = config('SMTP_PORT');
  const user = config('SMTP_USER');
  const pass = config('SMTP_PASSWORD');
  const key = JSON.stringify([host, port, user, pass]);
  if (key !== transportKey) {
    transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      // never send a password over an unencrypted connection
      requireTLS: port !== 465 && Boolean(user),
      ...(user ? { auth: { user, pass } } : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
    });
    transportKey = key;
  }
  return transport;
}

/** 'smtp', 'resend', or null when email is not set up. */
export function mailProvider() {
  const choice = config('MAIL_PROVIDER');
  const hasSmtp = Boolean(config('SMTP_HOST') && (!config('SMTP_USER') || config('SMTP_PASSWORD')));
  const hasResend = Boolean(config('RESEND_API_KEY'));
  if (choice !== 'resend' && hasSmtp) return 'smtp';
  if (choice !== 'smtp' && hasResend) return 'resend';
  return null;
}

/** Resend's trial sender means nothing to an SMTP server, so the login address is used. */
function sender(provider) {
  const from = config('MAIL_FROM');
  const user = config('SMTP_USER');
  return provider === 'smtp' && /@resend\.dev>?$/.test(from) && user?.includes('@') ? user : from;
}

/** Messages captured during tests. */
export const outbox = [];

/** Sends one email and says why when it could not. */
async function deliver({ to, subject, text, html, replyTo }) {
  const provider = mailProvider();
  const from = sender(provider);
  if (env.isTest) {
    outbox.push({ from, to, subject, text, replyTo });
    return { sent: true };
  }
  if (!provider) {
    if (env.isProduction) {
      logger.warn(`Email is not set up, not sent: "${subject}"`);
    } else {
      // Development without a key: print the email so flows can still be tried.
      logger.info(`\n----- EMAIL PREVIEW -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n-------------------------`);
    }
    return { sent: false, reason: 'Email is not set up' };
  }
  const message = { from, to, subject, text, html, replyTo };
  try {
    if (provider === 'smtp') {
      await smtp().sendMail(message);
    } else {
      const { error } = await resend().emails.send(message);
      if (error) throw new Error(error.message);
    }
    return { sent: true };
  } catch (error) {
    logger.error('Email could not be sent:', error.message);
    const blocked = ['ETIMEDOUT', 'ESOCKET', 'ECONNECTION'].includes(error.code);
    return {
      sent: false,
      reason: blocked ? `${error.message}. Check the server and port; some hosts block SMTP.` : error.message,
    };
  }
}

export const sendMail = async (message) => (await deliver(message)).sent;

/** The site name set in admin, used to sign emails. */
export const brandName = async () => siteNameOf(await getSettingsDoc());

/** Where contact messages are emailed: the chosen address, else the owner's. */
export async function contactReceiver() {
  const chosen = config('CONTACT_RECEIVER_EMAIL');
  if (chosen) return chosen;
  const owner = await Admin.findOne({ role: 'owner' }).select('email');
  return owner?.email ?? env.ADMIN_EMAIL;
}

const layout = (brand, title, body) => `
<div style="background:#f4f5f7;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px">
    <h2 style="margin:0 0 16px;color:#111827">${escapeHtml(title)}</h2>
    ${body}
    <p style="margin:32px 0 0;color:#9ca3af;font-size:12px">${escapeHtml(brand)}</p>
  </div>
</div>`;

export function sendPasswordResetMail(admin, link, brand = env.APP_NAME) {
  const minutes = config('RESET_TOKEN_MINUTES');
  return sendMail({
    to: admin.email,
    subject: `Reset your ${brand} password`,
    text: `Hi ${admin.name},\n\nOpen this link to set a new password:\n${link}\n\nThe link works once and expires in ${minutes} minutes. If you did not ask for it, ignore this email.`,
    html: layout(
      brand,
      'Reset your password',
      `<p style="color:#374151">Hi ${escapeHtml(admin.name)}, click the button below to set a new password.</p>
       <p style="margin:24px 0"><a href="${escapeHtml(link)}" style="background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block">Set new password</a></p>
       <p style="color:#6b7280;font-size:14px">The link works once and expires in ${minutes} minutes. If you did not ask for it, ignore this email.</p>`,
    ),
  });
}

export async function sendPasswordChangedMail(admin) {
  // with email switched off there is nobody to tell
  if (!mailProvider()) return false;
  // callers do not wait for this, so a failure here must never go unhandled
  const brand = await brandName().catch(() => env.APP_NAME);
  const text = `Hi ${admin.name},\n\nYour ${brand} admin password was just changed using a recovery code. If this was not you, reset the password at once.`;
  return sendMail({
    to: admin.email,
    subject: `Your ${brand} password was changed`,
    text,
    html: layout(brand, 'Password changed', `<p style="color:#374151;white-space:pre-wrap">${escapeHtml(text)}</p>`),
  });
}

export function sendContactMail(to, message, brand = env.APP_NAME) {
  const rows = [
    ['Name', message.name],
    ['Email', message.email],
    ['Phone', message.phone],
    ['Subject', message.subject],
  ].filter(([, value]) => value);

  return sendMail({
    to,
    replyTo: message.email,
    subject: `New portfolio message from ${message.name}`,
    text: `${rows.map(([key, value]) => `${key}: ${value}`).join('\n')}\n\n${message.message}`,
    html: layout(
      brand,
      'New contact message',
      `${rows.map(([key, value]) => `<p style="margin:4px 0;color:#374151"><b>${key}:</b> ${escapeHtml(value)}</p>`).join('')}
       <p style="white-space:pre-wrap;color:#111827;border-top:1px solid #e5e7eb;padding-top:16px">${escapeHtml(message.message)}</p>`,
    ),
  });
}

export function sendTestMail(to, brand = env.APP_NAME) {
  const text = 'Your email settings work. Contact messages and password reset links will be sent like this.';
  return deliver({
    to,
    subject: `${brand}: test email`,
    text,
    html: layout(brand, 'Test email', `<p style="color:#374151">${escapeHtml(text)}</p>`),
  });
}
