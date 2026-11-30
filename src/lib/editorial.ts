import type { EditorialImageName } from "@/generated/editorial-images";
import type { RoomId } from "./rooms";

/**
 * Room cards that show an AI-generated editorial concept image instead of the CGI card render.
 * Presentation only: rates, capacity and the booking flow (which keeps `room.image`) are unchanged.
 * Villa Calvessa: the CGI villa render re-uses another set (see docs/IMAGE_BRIEFS.md), so the
 * owner-approved AI concept is used for the card; the CGI renders stay in the villa gallery.
 */
export const ROOM_CARD_EDITORIAL: Partial<Record<RoomId, EditorialImageName>> = {
  "villa-calvessa": "ai-card-villa",
};
