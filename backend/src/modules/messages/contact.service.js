import { z } from 'zod';
import { brandName, contactReceiver, sendContactMail } from '../../services/mail.service.js';
import { email, optionalText, requiredText } from '../../utils/validators.js';
import { notify } from '../notifications/notification.service.js';
import { bumpStat } from '../stats/stats.js';
import { Message } from './message.model.js';

export const contactSchema = z.object({
  name: requiredText('Name', 80),
  email,
  phone: optionalText(30),
  subject: optionalText(150),
  message: z
    .string({ error: 'Message is required' })
    .trim()
    .min(10, 'Message should be at least 10 characters')
    .max(5000, 'Message is too long'),
  website: z.string().max(200).optional(), // honeypot: humans never see this field
});

export async function receiveContact({ website, ...data }) {
  if (website) return; // bot: pretend it worked

  // a double click or retry must not create the same message twice
  const duplicate = await Message.exists({
    email: data.email,
    message: data.message,
    createdAt: { $gt: new Date(Date.now() - 10 * 60000) },
  });
  if (duplicate) return;

  const saved = await Message.create(data);
  await bumpStat('messages');
  await notify({
    type: 'message',
    title: `New message from ${saved.name}`,
    body: (saved.subject || saved.message).slice(0, 160),
    link: `/messages?open=${saved.id}`,
  });

  const [receiver, brand] = await Promise.all([contactReceiver(), brandName()]);
  // the message is already stored, so the visitor need not wait for the email
  if (receiver) sendContactMail(receiver, saved, brand);
}
