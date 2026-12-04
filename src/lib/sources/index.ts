// To add a new life source (Notion, Readwise, Strava, Spotify…): write a file
// that exports a `Source`, then add it to this list.
import { todoist } from "./todoist";
import { gmail, calendar } from "./google";
import { github } from "./github";
export type { Source, Signal } from "./types";

export const sources = [todoist, gmail, calendar, github];
