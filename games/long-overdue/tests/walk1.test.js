import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS } from '../src/world/places.js';
import { check } from '../tools/walkable.js';
test('everything can be reached on foot, part 1 of 3', () => { assert.deepEqual(check(Object.keys(ROOMS).filter((_, i) => i % 3 === 0)), []); });
