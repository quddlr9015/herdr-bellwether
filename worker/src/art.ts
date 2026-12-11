/** The website's pictures from the app's monster skin: the felt room by day and by night, and the seven monsters. Served at /art/<name>. */
import ROOM from "./assets/art/room.webp";
import ROOM_NIGHT from "./assets/art/room-night.webp";
import MONSTER_0 from "./assets/art/monster-0.webp";
import MONSTER_1 from "./assets/art/monster-1.webp";
import MONSTER_2 from "./assets/art/monster-2.webp";
import MONSTER_3 from "./assets/art/monster-3.webp";
import MONSTER_4 from "./assets/art/monster-4.webp";
import MONSTER_5 from "./assets/art/monster-5.webp";
import MONSTER_6 from "./assets/art/monster-6.webp";

export const ART: Record<string, ArrayBuffer> = {
  "room.webp": ROOM, "room-night.webp": ROOM_NIGHT,
  "monster-0.webp": MONSTER_0, "monster-1.webp": MONSTER_1, "monster-2.webp": MONSTER_2, "monster-3.webp": MONSTER_3,
  "monster-4.webp": MONSTER_4, "monster-5.webp": MONSTER_5, "monster-6.webp": MONSTER_6,
};
