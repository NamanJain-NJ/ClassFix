export const PROFESSIONS = [
  "Electrician",
  "Plumber",
  "Carpenter",
  "AC / HVAC Technician",
  "Smart Board Technician",
  "Projector Technician",
  "IT / Network Technician",
  "General Maintenance Worker",
  "Furniture Repair Technician",
  "Other",
];

export const AVAILABILITY_LABELS = {
  AVAILABLE: "Available",
  BUSY: "Busy",
  UNAVAILABLE: "Unavailable",
} as const;

export type WorkerAvailability = keyof typeof AVAILABILITY_LABELS;

const suggestions: Record<string, string[]> = {
  FAN: ["Electrician"],
  LIGHT: ["Electrician"],
  TABLE_SWITCH: ["Electrician"],
  SWITCH: ["Electrician"],
  ELECTRICAL: ["Electrician"],
  PLUMBING: ["Plumber"],
  WATER_LEAKAGE: ["Plumber"],
  FURNITURE: ["Carpenter", "Furniture Repair Technician"],
  DESK: ["Carpenter", "Furniture Repair Technician"],
  CHAIR: ["Carpenter", "Furniture Repair Technician"],
  AC: ["AC / HVAC Technician"],
  AIR_CONDITIONER: ["AC / HVAC Technician"],
  HVAC: ["AC / HVAC Technician"],
  SMART_BOARD: ["Smart Board Technician"],
  PROJECTOR: ["Projector Technician"],
  NETWORK: ["IT / Network Technician"],
  INTERNET: ["IT / Network Technician"],
};

export function suggestedProfessions(
  assetType?: string | null,
  category?: string | null,
  description = "",
) {
  for (const value of [assetType, category]) {
    const key = value?.trim().toUpperCase().replace(/[\s-]+/g, "_");
    if (key && Object.hasOwn(suggestions, key)) return suggestions[key];
  }
  return /\b(water leak(?:age|ing)?|leaking (?:pipe|tap|faucet)|broken (?:pipe|tap|faucet))\b/i.test(description)
    ? suggestions.PLUMBING
    : [];
}
