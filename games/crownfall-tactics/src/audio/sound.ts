/** What the rest of the game needs from the sound system. */
export interface Sound {
  /** `hz` sets the pitch of a voice. */
  play(id: string, pan?: number, hz?: number): void;
  music(id: string | null): void;
  /** The sounds of a place: a list of layers, or none. */
  ambient?(layers: string[]): void;
  volumes(music: number, sfx: number): void;
  update(dt: number): void;
}
export const SILENT: Sound = { play() {}, music() {}, volumes() {}, update() {} };
