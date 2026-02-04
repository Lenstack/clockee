export interface TPlan {
  id: string;
  name: string;
  price: number;
  features: string[];
  seats: number;
  limits: {
    users: number;
    projects: number;
    tasks: number;
  };
}

export const PLANS: TPlan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    features: ["Unlimited users", "Unlimited projects", "Unlimited tasks"],
    seats: 1,
    limits: {
      users: 1,
      projects: 1,
      tasks: 1,
    },
  },
  {
    id: "basic",
    name: "Basic",
    price: 5,
    features: ["Unlimited users", "Unlimited projects", "Unlimited tasks"],
    seats: 1,
    limits: {
      users: 1,
      projects: 1,
      tasks: 1,
    },
  },
  {
    id: "pro",
    name: "Pro",
    price: 10,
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
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 20,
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
  },
];
