import { cn } from '../../lib/utils.js';
import { Reveal } from '../animations/Reveal.jsx';
import { TextReveal, Underline } from '../animations/TextReveal.jsx';

export function SectionHeading({ title, subtitle, align = 'center', as: Heading = 'h2' }) {
  const centered = align === 'center';
  return (
    <header className={cn('mb-12 flex flex-col sm:mb-16', centered ? 'items-center text-center' : 'items-start')}>
      {subtitle && (
        <Reveal as="p" className="mb-3 text-xs font-semibold tracking-[0.2em] text-accent-text uppercase">
          {subtitle}
        </Reveal>
      )}
      <Heading className="section-title font-bold tracking-tight">
        <TextReveal text={title} />
      </Heading>
      <Underline />
    </header>
  );
}

export function Section({ id, title, subtitle, children, className }) {
  return (
    <section id={id} aria-label={title} className={cn('py-16 sm:py-24 lg:py-28', className)}>
      <div className="wrap">
        <SectionHeading title={title} subtitle={subtitle} />
        {children}
      </div>
    </section>
  );
}
