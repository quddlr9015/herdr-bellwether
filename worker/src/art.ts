/** The website's pictures: the app's felt room by day and by night, its seven monsters, and its Today, History and Ranking screens
 * (made with demo data) in each language. Served at /art/<name>. */
import ROOM from "./assets/art/room.webp";
import ROOM_NIGHT from "./assets/art/room-night.webp";
import MONSTER_0 from "./assets/art/monster-0.webp";
import MONSTER_1 from "./assets/art/monster-1.webp";
import MONSTER_2 from "./assets/art/monster-2.webp";
import MONSTER_3 from "./assets/art/monster-3.webp";
import MONSTER_4 from "./assets/art/monster-4.webp";
import MONSTER_5 from "./assets/art/monster-5.webp";
import MONSTER_6 from "./assets/art/monster-6.webp";
import APP_TODAY_EN from "./assets/art/app-today-en.webp";
import APP_TODAY_KO from "./assets/art/app-today-ko.webp";
import APP_TODAY_JA from "./assets/art/app-today-ja.webp";
import APP_TODAY_ZH_HANS from "./assets/art/app-today-zh-hans.webp";
import APP_HISTORY_EN from "./assets/art/app-history-en.webp";
import APP_HISTORY_KO from "./assets/art/app-history-ko.webp";
import APP_HISTORY_JA from "./assets/art/app-history-ja.webp";
import APP_HISTORY_ZH_HANS from "./assets/art/app-history-zh-hans.webp";
import APP_RANKING_EN from "./assets/art/app-ranking-en.webp";
import APP_RANKING_KO from "./assets/art/app-ranking-ko.webp";
import APP_RANKING_JA from "./assets/art/app-ranking-ja.webp";
import APP_RANKING_ZH_HANS from "./assets/art/app-ranking-zh-hans.webp";

export const ART: Record<string, ArrayBuffer> = {
  "room.webp": ROOM, "room-night.webp": ROOM_NIGHT,
  "monster-0.webp": MONSTER_0, "monster-1.webp": MONSTER_1, "monster-2.webp": MONSTER_2, "monster-3.webp": MONSTER_3,
  "monster-4.webp": MONSTER_4, "monster-5.webp": MONSTER_5, "monster-6.webp": MONSTER_6,
  "app-today-en.webp": APP_TODAY_EN,
  "app-today-ko.webp": APP_TODAY_KO,
  "app-today-ja.webp": APP_TODAY_JA,
  "app-today-zh-hans.webp": APP_TODAY_ZH_HANS,
  "app-history-en.webp": APP_HISTORY_EN,
  "app-history-ko.webp": APP_HISTORY_KO,
  "app-history-ja.webp": APP_HISTORY_JA,
  "app-history-zh-hans.webp": APP_HISTORY_ZH_HANS,
  "app-ranking-en.webp": APP_RANKING_EN,
  "app-ranking-ko.webp": APP_RANKING_KO,
  "app-ranking-ja.webp": APP_RANKING_JA,
  "app-ranking-zh-hans.webp": APP_RANKING_ZH_HANS,
};
