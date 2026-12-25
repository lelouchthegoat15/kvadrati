// Builds: boards together with their rules, published by players for everybody.
import { buildBoard } from './board.ts';
import type { Board, BoardRecipe, GameSettings, ImageRef, LocalText, Tile } from './types.ts';

export interface Build { settings: GameSettings; recipe: BoardRecipe }

export const MAX_NOTE = 120;
/** A build with this many characters or more is not taken: too many large pictures. */
export const MAX_BUILD_CHARS = 1_500_000;

/** What the notice board shows of a build. The board itself comes when somebody opens it. */
export interface BuildInfo {
  id: string;
  name: LocalText;
  note: LocalText; // one line by its author, may be empty
  by: { id: string; name: string }; // public player id
  at: number; // published, or changed the last time
  plays: number; // games started with it
  likes: number;
  liked?: boolean; // by the one who asks
  hidden?: boolean; // reported by several players: only the author still sees it
  image: ImageRef; // an uploaded one is an address on the server
  groups: { name: LocalText; color: string; image?: ImageRef }[]; // those that lie on the board; an uploaded picture is left out
  squares: string; // the ring, one letter for each square: see `squaresOf`
  settings: GameSettings;
}
export type BuildSort = 'top' | 'new' | 'mine';

const LETTERS: Record<Exclude<Tile['kind'], 'property'>, string> = {
  start: 'O', lift: 'O', holiday: 'O', goToLift: 'O', airport: 'A', company: 'C', tax: 'T', card: 'M',
};
/** Cities are small letters, `a` for the first set of the board and so on. */
export const squaresOf = (board: Board) =>
  board.tiles.map((t) => (t.kind === 'property' ? String.fromCharCode(97 + board.groupOrder.indexOf(t.group)) : LETTERS[t.kind])).join('');

export function infoOf({ settings, recipe }: Build, rest: Pick<BuildInfo, 'id' | 'note' | 'by' | 'at' | 'plays' | 'likes'>): BuildInfo {
  const board = buildBoard(recipe, settings.row);
  return {
    ...rest,
    name: recipe.name,
    image: recipe.image,
    groups: board.groupOrder.map((id) => {
      const { name, color, image } = board.groups[id];
      return { name, color, ...(image.type !== 'upload' && { image }) };
    }),
    squares: squaresOf(board),
    settings,
  };
}
