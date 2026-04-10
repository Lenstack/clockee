export interface TPlan {
  id: string;
  name: string;
  description: string;
  price: number;
  credits: number;
  features: string[];
  seats: number;
  limits: {
    users: number;
    projects: number;
    tasks: number;
  };
  popular: boolean;
}

export const PLANS: TPlan[] = [
  {
    id: "free",
    name: "Free",
    description: "Free plan with limited features",
    price: 0,
    credits: 5,
    features: ["Unlimited users", "Unlimited projects", "Unlimited tasks"],
    seats: 1,
    limits: {
      users: 1,
      projects: 1,
      tasks: 1,
    },
    popular: false,
  },
  {
    id: "basic",
    name: "Basic",
    description: "Basic plan with unlimited features",
    price: 5,
    credits: 50,
    features: ["Unlimited users", "Unlimited projects", "Unlimited tasks"],
    seats: 1,
    limits: {
      users: 1,
      projects: 1,
      tasks: 1,
    },
    popular: true,
  },
  {
    id: "pro",
    name: "Pro",
    description: "Pro plan with unlimited features",
    price: 10,
    credits: 100,
    features: [
      "Unlimited users",
      "Unlimited projects",
      "Unlimited tasks",
      "Priority support",
    ],
    seats: 5,
    limits: {
      users: 5,
      projects: 5,
      tasks: 5,
    },
    popular: false,
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "Enterprise plan with unlimited features",
    price: 20,
    credits: 200,
    features: [
      "Unlimited users",
      "Unlimited projects",
      "Unlimited tasks",
      "Priority support",
      "Custom branding",
    ],
    seats: 10,
    limits: {
      users: 10,
      projects: 10,
      tasks: 10,
    },
    popular: false,
  },
];
