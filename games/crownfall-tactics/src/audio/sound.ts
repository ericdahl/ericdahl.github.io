/** What the rest of the game needs from the sound system. */
export interface Sound {
  play(id: string, pan?: number): void;
  music(id: string | null): void;
  volumes(music: number, sfx: number): void;
  update(dt: number): void;
}
export const SILENT: Sound = { play() {}, music() {}, volumes() {}, update() {} };
