export interface Plan {
  eyebrow: string;
  name: string;
  price: string;
  cadence: string;
  note: string;
  features: string[];
  highlighted: boolean;
}

export const plans: Plan[] = [
  {
    eyebrow: 'Entry',
    name: 'Basic',
    price: '$140',
    cadence: '/mo +HST',
    note: '3-month commitment for new members, then month-to-month',
    features: [
      'Up to 2 classes per week',
      'One art — Karate or BJJ',
    ],
    highlighted: false,
  },
  {
    eyebrow: 'Most Popular',
    name: 'Core',
    price: '$170',
    cadence: '/mo +HST',
    note: 'No signup fee · No term limit',
    features: [
      'Unlimited classes in one art',
      'Karate or BJJ',
      'Adult / Youth / Kids',
    ],
    highlighted: false,
  },
  {
    eyebrow: 'Both Arts',
    name: 'Complete',
    price: '$220',
    cadence: '/mo +HST',
    note: 'No signup fee · No term limit',
    features: [
      'Unlimited Karate & BJJ',
      'Both arts included',
      'Adult / Youth / Kids',
    ],
    highlighted: true,
  },
];

// Lowest published monthly membership price, for lightweight cross-page mentions.
export const startingPlan = plans[0];
export const startingPriceLabel = `${startingPlan.price}${startingPlan.cadence}`;

export const kickstart = {
  price: '$140',
  cadence: 'per session',
  note: '8-week session',
};
