import { useMutation } from '@tanstack/react-query';
import { CircleAlert, CircleCheck, Loader2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useForm } from 'react-hook-form';
import { Reveal } from '../components/animations/Reveal.jsx';
import { buttonClass } from '../components/ui/Button.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { SocialLinks } from '../components/ui/SocialLinks.jsx';
import { api, errorMessage } from '../lib/api.js';
import { cn } from '../lib/utils.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Field({ label, name, error, optional, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={`contact-${name}`} className="mb-1.5 block text-sm font-medium">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children({
        id: `contact-${name}`,
        'aria-invalid': error ? 'true' : undefined,
        'aria-describedby': error ? `contact-${name}-error` : undefined,
      })}
      {error && (
        <p id={`contact-${name}-error`} className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
          {error.message}
        </p>
      )}
    </div>
  );
}

function ContactForm() {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { name: '', email: '', phone: '', subject: '', message: '', website: '' } });

  const send = useMutation({
    mutationFn: (values) => api.post('/contact', values),
    onSuccess: () => reset(),
    onError: (error) => {
      for (const [field, message] of Object.entries(error.response?.data?.errors ?? {})) setError(field, { message });
    },
  });

  return (
    <div className="card relative overflow-hidden p-6 sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        {send.isSuccess ? (
          <motion.div
            key="sent"
            role="status"
            className="flex min-h-96 flex-col items-center justify-center text-center"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.1 }}>
              <CircleCheck className="size-16 text-emerald-500" />
            </motion.span>
            <h3 className="mt-4 text-2xl font-semibold">Message sent!</h3>
            <p className="mt-2 mb-6 max-w-xs text-sm text-muted">Thanks for reaching out. I will get back to you soon.</p>
            <button type="button" className={buttonClass('outline')} onClick={() => send.reset()}>
              Send another message
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            noValidate
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={handleSubmit((values) => send.mutate(values))}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Field label="Name" name="name" error={errors.name}>
              {(props) => (
                <input
                  {...props}
                  className="field"
                  autoComplete="name"
                  placeholder="Your name"
                  {...register('name', { required: 'Name is required', maxLength: { value: 80, message: 'Name is too long' } })}
                />
              )}
            </Field>
            <Field label="Email" name="email" error={errors.email}>
              {(props) => (
                <input
                  {...props}
                  type="email"
                  className="field"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register('email', { required: 'Email is required', pattern: { value: EMAIL, message: 'Enter a valid email address' } })}
                />
              )}
            </Field>
            <Field label="Phone" name="phone" optional error={errors.phone}>
              {(props) => (
                <input {...props} type="tel" className="field" autoComplete="tel" maxLength={30} {...register('phone')} />
              )}
            </Field>
            <Field label="Subject" name="subject" optional error={errors.subject}>
              {(props) => <input {...props} className="field" maxLength={150} {...register('subject')} />}
            </Field>
            <Field label="Message" name="message" error={errors.message} className="sm:col-span-2">
              {(props) => (
                <textarea
                  {...props}
                  rows={5}
                  className="field resize-y"
                  placeholder="Tell me about your project or idea…"
                  data-lenis-prevent
                  {...register('message', {
                    required: 'Message is required',
                    minLength: { value: 10, message: 'Message should be at least 10 characters' },
                    maxLength: { value: 5000, message: 'Message is too long' },
                  })}
                />
              )}
            </Field>

            {/* hidden from people; only bots fill it in */}
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" {...register('website')} />

            {send.isError && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-500/10 p-3 text-sm text-red-600 sm:col-span-2 dark:text-red-400">
                <CircleAlert className="mt-0.5 size-4 shrink-0" /> {errorMessage(send.error)}
              </p>
            )}

            <button type="submit" disabled={send.isPending} className={cn(buttonClass(), 'sm:col-span-2')}>
              {send.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Sending…
                </>
              ) : (
                <>
                  Send message <Send className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </>
              )}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Contact({ section, data }) {
  const { profile, settings, social } = data;
  const details = [
    profile.email && { icon: Mail, label: 'Email', value: profile.email, href: `mailto:${profile.email}` },
    profile.phone && { icon: Phone, label: 'Phone', value: profile.phone, href: `tel:${profile.phone.replace(/\s/g, '')}` },
    profile.location && { icon: MapPin, label: 'Location', value: profile.location },
  ].filter(Boolean);

  return (
    <Section id="contact" title={section.title} subtitle={section.subtitle}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Reveal from="right" className="space-y-4">
          <p className="leading-relaxed text-muted">
            {settings.contactNote || 'Have a project in mind or just want to say hi? Send a message and I will reply soon.'}
          </p>
          {details.map(({ icon: Icon, label, value, href }) => {
            const Tag = href ? 'a' : 'div';
            return (
              <Tag key={label} href={href} className={cn('card flex items-center gap-4 p-4', href && 'card-hover')}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent-text">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs text-muted">{label}</span>
                  <span className="block font-medium [overflow-wrap:anywhere]">{value}</span>
                </span>
              </Tag>
            );
          })}
          <SocialLinks links={social} className="pt-2" />
        </Reveal>

        <Reveal from="left" delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </Section>
  );
}
