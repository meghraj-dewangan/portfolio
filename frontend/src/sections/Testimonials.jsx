import { ChevronLeft, ChevronRight, Pause, Play, Quote, Star } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Reveal } from '../components/animations/Reveal.jsx';
import { iconButtonClass } from '../components/ui/Button.jsx';
import { Section } from '../components/ui/SectionHeading.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { cn, initials } from '../lib/utils.js';

const AUTOPLAY_MS = 6500;

const slide = {
  enter: (direction) => ({ opacity: 0, x: direction * 60 }),
  center: { opacity: 1, x: 0 },
  exit: (direction) => ({ opacity: 0, x: direction * -60 }),
};

export function Testimonials({ section, data }) {
  const items = data.testimonials;
  const reduced = useReducedMotion();
  const [[index, direction], setPage] = useState([0, 1]);
  const [hovering, setHovering] = useState(false);
  const [stopped, setStopped] = useState(false);
  const many = items.length > 1;
  const current = items[index % items.length];
  const playing = many && !hovering && !stopped && !reduced;

  const go = (step) => setPage(([i]) => [(i + step + items.length) % items.length, step]);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setTimeout(() => go(1), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [playing, index, items.length]);

  return (
    <Section id="testimonials" title={section.title} subtitle={section.subtitle}>
      <Reveal className="mx-auto max-w-3xl">
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Testimonials"
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setHovering(false)}
        >
          <div className="card relative overflow-hidden px-6 py-10 text-center sm:px-14">
            <Quote aria-hidden className="absolute top-5 left-5 size-10 text-accent/25" />
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.figure
                key={current.id}
                custom={direction}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3 }}
                drag={many ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={(_event, info) => {
                  if (Math.abs(info.offset.x) > 60) go(info.offset.x < 0 ? 1 : -1);
                }}
                className={cn('touch-pan-y', many && 'cursor-grab active:cursor-grabbing')}
              >
                <div className="mb-5 flex justify-center gap-1" role="img" aria-label={`Rated ${current.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} className={cn('size-5', star <= current.rating ? 'fill-amber-400 text-amber-400' : 'text-line')} />
                  ))}
                </div>
                <blockquote className="text-lg leading-relaxed whitespace-pre-line sm:text-xl">{current.message}</blockquote>
                <figcaption className="mt-8 flex flex-col items-center gap-3">
                  {current.avatar ? (
                    <SmartImage image={current.avatar} alt="" sizes="64px" className="size-16 rounded-full ring-2 ring-accent" imgClassName="pointer-events-none" />
                  ) : (
                    <span className="grid size-16 place-items-center rounded-full bg-accent/15 font-display text-lg font-bold text-accent-text">
                      {initials(current.name)}
                    </span>
                  )}
                  <span>
                    <span className="block font-semibold">{current.name}</span>
                    <span className="block text-sm text-muted">{[current.designation, current.company].filter(Boolean).join(', ')}</span>
                  </span>
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>

          {many && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <button type="button" className={iconButtonClass()} onClick={() => go(-1)} aria-label="Previous testimonial">
                <ChevronLeft className="size-5" />
              </button>
              <div className="flex gap-1.5">
                {items.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Show testimonial ${i + 1}`}
                    aria-current={i === index ? 'true' : undefined}
                    onClick={() => setPage([i, i > index ? 1 : -1])}
                    className={cn('h-2 rounded-full transition-all duration-300', i === index ? 'w-7 bg-accent' : 'w-2 bg-muted/35')}
                  />
                ))}
              </div>
              <button type="button" className={iconButtonClass()} onClick={() => go(1)} aria-label="Next testimonial">
                <ChevronRight className="size-5" />
              </button>
              {!reduced && (
                <button type="button" className={iconButtonClass()} onClick={() => setStopped((value) => !value)} aria-label={stopped ? 'Start autoplay' : 'Pause autoplay'}>
                  {stopped ? <Play className="size-4" /> : <Pause className="size-4" />}
                </button>
              )}
            </div>
          )}
        </div>
      </Reveal>
    </Section>
  );
}
