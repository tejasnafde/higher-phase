// Every material there is, made once and shared by all districts, so that a
// surface looks the same wherever it is and shaders are compiled once.
import type { ShaderMaterial } from 'three';
import { finish, puffMaterial, shadowOf, veilOf, waterMaterial, wireMaterial, type Finish } from './material';
import { paintSigns } from './models/signs';
import type { Stage } from './stage';

export interface Pair { picture: ShaderMaterial; shadow: ShaderMaterial }

export class Palette {
  private readonly pairs = new Map<Finish, Pair>();
  private readonly signs = paintSigns();
  readonly crop: ShaderMaterial;
  readonly cropShadow: ShaderMaterial;
  readonly canal: ShaderMaterial;
  readonly still: ShaderMaterial;
  readonly sea: ShaderMaterial;
  /** The wide water of a made ground, and its open sea, which has no picture of a coast under it. */
  readonly river: ShaderMaterial;
  readonly deep: ShaderMaterial;
  /** The sea over coral sand, which shines through it where it is shallow. */
  readonly reef: ShaderMaterial;
  /** Flood water, brown with the soil it carries. */
  readonly mud: ShaderMaterial;
  readonly wire: ShaderMaterial;
  readonly puff: ShaderMaterial;
  /** Depth alone, for what hides much of what is behind it. */
  readonly veil: ShaderMaterial;
  constructor(private readonly stage: Stage) {
    const { light } = stage;
    this.crop = finish(light, 'standing');
    this.cropShadow = shadowOf(light, 'crop');
    this.canal = waterMaterial(light, { flow: 0.9, colour: [0.105, 0.125, 0.075] });
    this.still = waterMaterial(light, { flow: 0.05, colour: [0.07, 0.095, 0.04] });
    this.river = waterMaterial(light, { flow: 0.7, colour: [0.095, 0.12, 0.085] });
    this.deep = waterMaterial(light, { flow: 0.35, colour: [0.06, 0.11, 0.105] });
    this.reef = waterMaterial(light, { flow: 0.35, colour: [0.045, 0.1, 0.115], reef: true });
    this.sea = waterMaterial(light, { flow: 0.35, colour: [0.075, 0.105, 0.09], under: true });
    this.mud = waterMaterial(light, { flow: 0.35, colour: [0.2, 0.145, 0.085] });
    this.wire = wireMaterial(light, stage.pixel);
    this.puff = puffMaterial(light);
    this.veil = veilOf(light);
  }
  /** The material of a finish and the one that throws its shadow. */
  pair(kind: Finish): Pair {
    let m = this.pairs.get(kind);
    if (!m) {
      m = { picture: finish(this.stage.light, kind, kind === 'sign' ? { uSigns: { value: this.signs } } : {}), shadow: shadowOf(this.stage.light, kind) };
      this.pairs.set(kind, m);
    }
    return m;
  }
  dispose(): void {
    for (const m of this.pairs.values()) { m.picture.dispose(); m.shadow.dispose(); }
    for (const m of [this.crop, this.cropShadow, this.canal, this.still, this.sea, this.river, this.deep, this.mud, this.wire, this.puff, this.veil]) m.dispose();
    this.signs.dispose();
  }
}
