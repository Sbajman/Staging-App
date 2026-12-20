import type { PhotoKind, Room, StagingStyle, TwilightLook } from "@/db/schema";

export const roomLabels: Record<Room, string> = {
  "living-room": "Living room",
  kitchen: "Kitchen",
  "dining-room": "Dining room",
  bedroom: "Bedroom",
  bathroom: "Bathroom",
  office: "Office",
  other: "Other room",
};

export const kindLabels: Record<PhotoKind, string> = {
  interior: "Interior",
  exterior: "Exterior",
};

/** A gallery view: everything, one side of the house, or one room. */
export type View = "all" | "unsorted" | "exterior" | "interior" | Room;

export function viewLabel(view: View) {
  if (view === "all") return "All photos";
  if (view === "unsorted") return "Not sorted";
  if (view === "exterior") return "Exterior";
  if (view === "interior") return "Interior, any room";
  return roomLabels[view];
}

export const styleLabels: Record<StagingStyle, string> = {
  modern: "Modern",
  scandinavian: "Scandinavian",
  "mid-century": "Mid-century",
  coastal: "Coastal",
  farmhouse: "Farmhouse",
  industrial: "Industrial",
  luxury: "Luxury",
};

export const lookLabels: Record<TwilightLook, string> = {
  "golden-hour": "Golden hour",
  dusk: "Dusk",
  night: "Night",
};
