import type { CrosswordLevel } from '../utils/crossword.utils';
import type { CrosswordMode } from '../models/crossword.model';

/**
 * Curated grids. Each entry uses a fixed seed, so the same puzzle is dealt
 * every time without storing the generated cells. Progress is keyed by level,
 * theme and seed, so a catalog card can show how far the player got.
 */
export interface CrosswordCatalogEntry {
  id: string;
  level: CrosswordLevel;
  themeId: string;
  mode: CrosswordMode;
  seed: number;
  /** Dense zero-block layout assigned to this curated puzzle. */
  templateId: string;
}

export const CROSSWORD_CATALOG: readonly CrosswordCatalogEntry[] = [
  { id: 'catalog-food-easy', level: 'easy', themeId: 'food-and-drink', mode: 'timed', seed: 41001, templateId: 'dense-9-a' },
  { id: 'catalog-outdoors-easy', level: 'easy', themeId: 'outdoors', mode: 'free', seed: 55957, templateId: 'dense-9-b' },
  { id: 'catalog-everyday-medium', level: 'medium', themeId: 'everyday-life', mode: 'timed', seed: 41003, templateId: 'dense-11-a' },
  { id: 'catalog-animals-medium', level: 'medium', themeId: 'animals', mode: 'free', seed: 41004, templateId: 'dense-11-b' },
  { id: 'catalog-travel-medium', level: 'medium', themeId: 'travel', mode: 'timed', seed: 41005, templateId: 'dense-11-c' },
  { id: 'catalog-home-easy', level: 'easy', themeId: 'at-home', mode: 'free', seed: 41006, templateId: 'dense-9-c' },
  { id: 'catalog-sports-easy', level: 'easy', themeId: 'sports', mode: 'timed', seed: 41007, templateId: 'dense-9-d' },
  { id: 'catalog-movies-hard', level: 'hard', themeId: 'movies-and-tv', mode: 'timed', seed: 47987, templateId: 'dense-13-b' },
  { id: 'catalog-music-hard', level: 'hard', themeId: 'music', mode: 'free', seed: 43003, templateId: 'dense-13-c' },
  { id: 'catalog-work-medium', level: 'medium', themeId: 'work-and-school', mode: 'timed', seed: 42007, templateId: 'dense-11-d' },
  { id: 'catalog-clothing-easy', level: 'easy', themeId: 'clothing', mode: 'free', seed: 50981, templateId: 'dense-9-e' },
  { id: 'catalog-buildings-medium', level: 'medium', themeId: 'buildings', mode: 'timed', seed: 43006, templateId: 'dense-11-e' },
  { id: 'catalog-technology-hard', level: 'hard', themeId: 'technology', mode: 'free', seed: 44004, templateId: 'dense-13-d' },
  { id: 'catalog-health-hard', level: 'hard', themeId: 'body-and-health', mode: 'timed', seed: 59957, templateId: 'dense-13-e' },
  { id: 'catalog-animals-hard', level: 'hard', themeId: 'animals', mode: 'timed', seed: 43009, templateId: 'dense-13-a' },
  { id: 'catalog-food-medium-free', level: 'medium', themeId: 'food-and-drink', mode: 'free', seed: 44007, templateId: 'dense-11-f' },
];
