import { usePortfolio, visibleSections } from '../features/portfolio/usePortfolio.js';
import { useSeo } from '../hooks/useSeo.js';
import { About } from '../sections/About.jsx';
import { Certificates } from '../sections/Certificates.jsx';
import { Contact } from '../sections/Contact.jsx';
import { FeaturedProjects } from '../sections/FeaturedProjects.jsx';
import { Hero } from '../sections/Hero.jsx';
import { Services } from '../sections/Services.jsx';
import { Skills } from '../sections/Skills.jsx';
import { Testimonials } from '../sections/Testimonials.jsx';
import { Education, Experience } from '../sections/Timeline.jsx';

// keys match the section list in Site settings
const SECTIONS = {
  about: About,
  skills: Skills,
  projects: FeaturedProjects,
  experience: Experience,
  education: Education,
  services: Services,
  certificates: Certificates,
  testimonials: Testimonials,
  contact: Contact,
};

export default function HomePage() {
  const data = usePortfolio();
  const { settings, profile } = data;
  const name = profile.name || settings.siteName;

  useSeo({
    title: settings.seo.title || [name, profile.headline].filter(Boolean).join(' · '),
    description: settings.seo.description || profile.intro,
    keywords: settings.seo.keywords,
    image: settings.seo.ogImage?.url || profile.avatar?.url,
  });

  return (
    <>
      <Hero data={data} />
      {visibleSections(data).map((section) => {
        const Component = SECTIONS[section.key];
        return <Component key={section.key} section={section} data={data} />;
      })}
    </>
  );
}
