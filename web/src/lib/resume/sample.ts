import type { Resume } from './types';

/** Starter content for a new resume. A made-up person, no real data. */
export const SAMPLE_RESUME: Resume = {
  id: 'sample',
  name: 'Jordan Rivera',
  contact: ['jordan@example.com', '+1 (555) 010-0000', 'github.com/jordanrivera'],
  sections: [
    {
      id: 'experience',
      heading: 'Experience',
      column: 'main',
      entries: [
        {
          id: 'exp-1',
          title: 'Acme Corp',
          subtitle: 'Software Engineer',
          meta: 'Jan 2024 – Present | San Diego, CA',
          bullets: [
            'Built a TypeScript reporting service that cut generation time by 42% for 3,000 users.',
            'Designed event-driven billing pipelines with Stripe Connect and PostgreSQL.',
            'Led the move of 14 services to containers, reducing deploys from 30 to 6 minutes.',
          ],
        },
        {
          id: 'exp-2',
          title: 'Globex',
          subtitle: 'Software Developer',
          meta: 'Mar 2022 – Dec 2023 | Remote',
          bullets: [
            'Shipped React features used by 50k monthly users; improved LCP by 1.1s.',
            'Wrote reusable UI components, reducing duplicate code by ~25%.',
          ],
        },
      ],
    },
    {
      id: 'projects',
      heading: 'Projects',
      column: 'main',
      entries: [
        {
          id: 'proj-1',
          title: 'Trailhead',
          subtitle: 'Full-stack web app',
          meta: '2023 | github.com/jordanrivera/trailhead',
          bullets: ['Route planner for hikers with offline maps; 1,200 weekly users.'],
        },
      ],
    },
    {
      id: 'education',
      heading: 'Education',
      column: 'side',
      entries: [
        {
          id: 'edu-1',
          title: 'State University',
          subtitle: '',
          meta: 'B.S. Computer Science | 2021',
          bullets: [],
        },
      ],
    },
    {
      id: 'skills',
      heading: 'Skills',
      column: 'side',
      entries: [
        { id: 'sk-1', title: 'Languages', subtitle: '', meta: '', bullets: ['TypeScript • Python • Go • SQL'] },
        { id: 'sk-2', title: 'Cloud', subtitle: '', meta: '', bullets: ['AWS • Docker • Vercel'] },
      ],
    },
  ],
};
