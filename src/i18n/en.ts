export type Translation = {
  app: { title: string; tagline: string };
  nav: { home: string; settings: string };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    startCta: string;
    learnMore: string;
    axis: Record<
      'competence' | 'compliance' | 'authenticity',
      { label: string; positive: string; negative: string }
    >;
  };
  common: { language: string; theme: string; back: string; next: string; submit: string };
};

export const en: Translation = {
  app: {
    title: 'Career Axis 3D',
    tagline: 'Your 3D workplace coordinate',
  },
  nav: {
    home: 'Home',
    settings: 'Settings',
  },
  home: {
    heroTitle: 'Where do you stand at work?',
    heroSubtitle:
      'A 6-minute assessment that places you on a three-axis map: expertise, compliance, and authenticity.',
    startCta: 'Start',
    learnMore: 'Learn more',
    axis: {
      competence: { label: 'Expertise', positive: 'expert', negative: 'outsider' },
      compliance: { label: 'Compliance', positive: 'conform', negative: 'autonomous' },
      authenticity: { label: 'Authenticity', positive: 'authentic', negative: 'performative' },
    },
  },
  common: {
    language: 'Language',
    theme: 'Theme',
    back: 'Back',
    next: 'Next',
    submit: 'Submit',
  },
};
