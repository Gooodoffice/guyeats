export const plans = [
  {
    id: "editorial", title: "Independent Editorial Review", audience: "Independent restaurants",
    description: "Find the story worth telling in your kitchen, your menu, and the community that keeps coming back.",
    deliverables: ["Food tasting & Independent review of your restaurant’s story", "1x Television episode feature", "Industry wide recommendations"], color: "peach",
  },
  {
    id: "campaign", title: "Restaurant Campaigns", audience: "Restaurant groups",
    description: "Build a creative brief around a new opening, a signature dish, or the next chapter of your restaurant group.",
    deliverables: ["Campaign concept and launch brief", "Market and location planning", "Content scope and promotional placement"], color: "lilac",
  },
  {
    id: "hospitality", title: "Hospitality Collaborations", audience: "Hospitality brands",
    description: "Give a culinary experience a story guests can connect with, from the first impression to the table.",
    deliverables: ["Concept and guest experience", "Creative deliverables", "Launch milestones and target audiences"], color: "sage",
  },
  {
    id: "events", title: "Events & Agency Projects", audience: "Event organizers and agencies",
    description: "Shape a food-led event or talent brief around the audience, venue, production needs, and timing.",
    deliverables: ["Event and activation", "Production and availability discussion", "Run of show"], color: "rose",
  },
] as const;

export type Plan = (typeof plans)[number];
export const agents = ["Stacey", "Zuri", "Sloane"] as const;
export type Agent = (typeof agents)[number];
export type Role = Agent | "Administrator";

export const cases = [
  {
    id: "diners", title: "Diners, Drive-Ins and Dives", type: "Restaurant storytelling", image: "pizza.jpg",
    alt: "Guy Fieri trying a slice of pizza",
    role: "A host of the Food Network series and visits restaurants to explore how their signature dishes are made.",
  },
  {
    id: "kitchen", title: "American Kitchen & Bar", type: "Hospitality concepts", image: "counter.jpg",
    alt: "Guy Fieri beside a counter of food",
    role: "Guy’s namesake concept brings his recipe and menu style into the guest experience.",
  },
  {
    id: "tv", title: "Guy’s Big Bite", type: "Culinary media", image: "kitchen.jpg",
    alt: "Guy Fieri speaking from a kitchen",
    role: "Food Network series and on screen recipe show.",
  },
] as const;

export const kitchenClip = { id: "kitchen-clip", title: "In the kitchen", image: "service.jpg", alt: "Guy Fieri serving food" } as const;
export const terryClip = { id: "snacks", title: "Food memories with Terry Crews", image: "portrait.jpg?v=2", alt: "Guy Fieri surrounded by dishes" } as const;

export const clips = [
  kitchenClip,
  terryClip,
  { id: "food-stories", title: "On tasting new things", image: "pizza.jpg", alt: "Guy Fieri trying a slice of pizza" },
] as const;

export const faqs = [
  ["Who should apply for an Independent Editorial Review?", "The review is designed for small, independent restaurants who want to share their story with their next walk-in customer."],
  ["What does the review cover?", "A specific dish tasting including a close look at your menu, location, audience, and the story behind the restaurant."],
  ["Does a review include a TV appearance?", "Additional free television appearances and promotional placements for qualified businesses."],
  ["When will I see the cost?", "Start by reviewing the engagement and submitting your brief. When your invoice is available, your application shows an amount due."],
  ["How do I follow up on my application?", "A booking reservation provides you with an official application reference. Contact support at any point with your reference to keep a link to the application."],
] as const;

export const budgets = ["Under $2,500", "$2,500–$10,000", "$10,000–$25,000", "$25,000+", "To be discussed"] as const;

export function planFor(id: string) {
  return plans.find((plan) => plan.id === id);
}

export function money(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
