import { BoxGeometry, Group, ShaderMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { crowd, disband } from '../../src/render/scatter';

describe('a crowd that is taken down', () => {
  it('leaves the form of its model to the others', () => {
    const form = new BoxGeometry(1, 1, 1);
    const scene = new Group();
    const [one, other] = [crowd('a', 'solid', form, new ShaderMaterial(), 2, scene), crowd('b', 'solid', form, new ShaderMaterial(), 2, scene)];
    // three.js deletes the buffer of every attribute that a form still has when it is disposed.
    let freed: string[] = [];
    let index: unknown = null;
    one.geometry.addEventListener('dispose', () => { freed = Object.keys(one.geometry.attributes); index = one.geometry.index; });
    disband(one);
    expect(freed.sort()).toEqual(['iTint', 'iWalk']);
    expect(index).toBeNull();
    expect(scene.children).toEqual([other]);
    expect(other.geometry.attributes.position).toBe(form.attributes.position);
    expect(other.geometry.index).toBe(form.index);
  });
});
