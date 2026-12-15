import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAvatarPose } from './avatarSignPoses.js';

describe('Avatar sign pose mapping (ISL vs ASL)', () => {
  it('returns distinct poses for ISL vs ASL supported letters', () => {
    const islB = getAvatarPose('ISL', 'b');
    const aslB = getAvatarPose('ASL', 'B');
    assert.equal(islB.usesLeftHand, true);
    assert.equal(aslB.usesLeftHand, false);
  });

  it('returns idle pose for unsupported ASL motion letters J and Z', () => {
    const idle = getAvatarPose('ASL', null);
    assert.deepEqual(getAvatarPose('ASL', 'J'), idle);
    assert.deepEqual(getAvatarPose('ASL', 'Z'), idle);
  });

  it('maps ISL J and Z explicitly with two-handed articulation', () => {
    const islJ = getAvatarPose('ISL', 'J');
    const islZ = getAvatarPose('ISL', 'Z');
    assert.equal(islJ.usesLeftHand, true);
    assert.equal(islZ.usesLeftHand, true);
  });
});
