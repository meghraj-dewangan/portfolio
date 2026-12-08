import { ArrowRight, Download, Mail } from 'lucide-react';
import { motion } from 'motion/react';
import { TextReveal } from '../components/animations/TextReveal.jsx';
import { Typewriter } from '../components/animations/Typewriter.jsx';
import { buttonClass } from '../components/ui/Button.jsx';
import { SmartImage } from '../components/ui/SmartImage.jsx';
import { SocialLinks } from '../components/ui/SocialLinks.jsx';
import { resumeUrl } from '../config/env.js';
import { techIcon } from '../features/icons.js';
import { visibleSections } from '../features/portfolio/usePortfolio.js';
import { useSectionNav } from '../hooks/useSectionNav.js';
import { initials } from '../lib/utils.js';

// where the floating skill badges sit around the photo
const CHIP_SPOTS = ['top-6 -left-3 sm:-left-8', 'top-1/3 -right-3 sm:-right-10', 'bottom-4 left-0 sm:-left-4', '-bottom-2 right-4'];

const fadeUp = (delay) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay, ease: [0.2, 0.7, 0.2, 1] },
});

function Portrait({ profile, name, skills }) {
  // the first ones in the order set in the admin panel
  const top = skills.slice(0, CHIP_SPOTS.length);

  return (
    <motion.div
      className="hero-portrait relative mx-auto size-60 sm:size-80"
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.2, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <div aria-hidden className="absolute -inset-6 rounded-full bg-accent/20 blur-3xl" />
      <div
        aria-hidden
        className="absolute -inset-1.5 animate-spin-slow rounded-full"
        style={{ background: 'conic-gradient(var(--accent), transparent 35%, var(--accent-2) 60%, transparent 85%, var(--accent))' }}
      />
      <div className="absolute inset-0.5 overflow-hidden rounded-full border-4 border-bg bg-surface">
        {profile.avatar ? (
          <SmartImage image={profile.avatar} alt={name} priority sizes="320px" className="size-full" />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-accent/25 to-accent-2/20 font-display text-7xl font-bold text-accent-text">
            {initials(name)}
          </div>
        )}
      </div>

      {top.map((skill, index) => {
        const Icon = techIcon(skill.name);
        return (
          <div key={skill.id} className={`hero-chip absolute animate-float ${CHIP_SPOTS[index]}`} style={{ animationDelay: `${index * -1.5}s` }} aria-hidden>
            <motion.div
              className="flex items-center gap-2 rounded-full border bg-surface/90 px-3 py-2 text-xs font-semibold whitespace-nowrap shadow-lg backdrop-blur"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.8 + index * 0.15 }}
            >
              <Icon className="size-4 text-accent-text" /> {skill.name}
            </motion.div>
          </div>
        );
      })}
    </motion.div>
  );
}

export function Hero({ data }) {
  const { profile, settings, social, skills } = data;
  const goTo = useSectionNav();
  const sections = visibleSections(data);
  const has = (key) => sections.some((item) => item.key === key);

  const name = profile.name || settings.siteName;
  const roles = profile.roles.length ? profile.roles : [profile.headline].filter(Boolean);
  const intro = profile.intro || (profile.roles.length ? profile.headline : '');
  const next = sections[0]?.key;

  return (
    <section id="home" aria-label="Introduction" className="hero relative flex min-h-svh items-center pt-28 pb-24">
      <div className="hero-grid wrap grid grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="hero-text order-2 text-center lg:order-1 lg:text-left">
          {profile.available && profile.availabilityLabel && (
            <motion.p {...fadeUp(0)} className="chip mb-6 py-1.5 text-ink">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative size-2 rounded-full bg-emerald-500" />
              </span>
              {profile.availabilityLabel}
            </motion.p>
          )}

          <h1 className="hero-title font-bold tracking-tight">
            <span className="block">
              <TextReveal text="Hi, I'm" />
            </span>
            <span className="block">
              <TextReveal text={name} delay={0.15} wordClassName="gradient-text" />
            </span>
          </h1>

          {roles.length > 0 && (
            <motion.p {...fadeUp(0.35)} className="mt-5 min-h-[1.6em] font-display text-xl font-medium sm:text-3xl">
              <Typewriter words={roles} />
            </motion.p>
          )}

          {intro && (
            <motion.p {...fadeUp(0.45)} className="mx-auto mt-5 max-w-xl leading-relaxed text-muted sm:text-lg lg:mx-0">
              {intro}
            </motion.p>
          )}

          <motion.div {...fadeUp(0.55)} className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
            {has('projects') && (
              <a href="/#projects" onClick={goTo('projects')} className={buttonClass()}>
                View my work <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </a>
            )}
            {profile.hasResume && (
              <a href={resumeUrl} className={buttonClass('outline')}>
                <Download className="size-4 transition-transform group-hover:translate-y-0.5" /> Download resume
              </a>
            )}
            {!profile.hasResume && has('contact') && (
              <a href="/#contact" onClick={goTo('contact')} className={buttonClass('outline')}>
                <Mail className="size-4" /> Contact me
              </a>
            )}
          </motion.div>

          <motion.div {...fadeUp(0.65)}>
            <SocialLinks links={social} className="mt-8 justify-center lg:justify-start" />
          </motion.div>
        </div>

        <div className="hero-photo order-1 lg:order-2">
          <Portrait profile={profile} name={name} skills={skills} />
        </div>
      </div>

      {next && (
        <a
          href={`/#${next}`}
          onClick={goTo(next)}
          aria-label="Scroll down"
          className="absolute bottom-6 left-1/2 hidden h-10 w-6 -translate-x-1/2 justify-center rounded-full border-2 border-muted/40 pt-2 [@media(min-height:700px)]:lg:flex"
        >
          <motion.span
            className="h-2 w-1 rounded-full bg-accent"
            animate={{ y: [0, 12, 0], opacity: [1, 0.2, 1] }}
            transition={{ duration: 1.8, repeat: Infinity }}
          />
        </a>
      )}
    </section>
  );
}
