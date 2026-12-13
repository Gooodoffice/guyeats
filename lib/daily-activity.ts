import { createHash } from "node:crypto";

const dayMs = 86_400_000;
const states: Readonly<Record<string, string>> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho",
  IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada",
  NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina",
  ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas",
  UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
  WI: "Wisconsin", WY: "Wyoming",
};
const stateNames = Object.values(states);

type GeoRequest = Request & { cf?: { country?: string; regionCode?: string } };

export type DailyActivity = { waitlist: number; bookings: number; state: string; refreshAfter: number };

function draw(day: number, key: string, choices: number) {
  const hash = createHash("sha256").update(`${key}:${day}`).digest();
  return hash.readUInt32BE(0) % choices;
}

function rotatingCount(day: number, key: string, min: number, max: number) {
  const size = max - min + 1;
  if (day % 2 === 0) return min + draw(day, key, size);

  // Each odd day avoids the two adjacent days so counts always change at midnight.
  const previous = min + draw(day - 1, key, size);
  const following = min + draw(day + 1, key, size);
  const choices = Array.from({ length: size }, (_, index) => min + index)
    .filter((value) => value !== previous && value !== following);
  return choices[draw(day, key, choices.length)];
}

function visitorState(request: GeoRequest) {
  const cloudflareCountry = request.cf?.country;
  const country = cloudflareCountry ?? request.headers.get("x-vercel-ip-country");
  if (country !== "US") return;

  const code = cloudflareCountry ? request.cf?.regionCode : request.headers.get("x-vercel-ip-country-region");
  if (code && /^[A-Z]{2}$/.test(code)) return states[code];
}

export function dailyActivity(request: GeoRequest, now = Date.now()): DailyActivity {
  const day = Math.floor(now / dayMs);
  return {
    waitlist: rotatingCount(day, "editorial-waitlist", 22, 43),
    bookings: rotatingCount(day, "editorial-bookings", 1, 4),
    state: visitorState(request) ?? stateNames[draw(day, "editorial-state", stateNames.length)],
    refreshAfter: (day + 1) * dayMs - now,
  };
}
