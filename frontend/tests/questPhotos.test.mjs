import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {TEAM_IDS} from '../src/lib/fanProfile.ts';
import {QUEST_PHOTO_FILES, questPhotoSources} from '../src/lib/questPhotos.ts';

test('all team and neutral photo slots point to actual JPEG files',()=>{
  for(const team of [...TEAM_IDS,'neutral'])for(const filename of Object.values(QUEST_PHOTO_FILES)) {
    const asset=new URL(`../public/images/quest/${team}/${filename}`,import.meta.url);
    assert.deepEqual([...readFileSync(asset).subarray(0,3)],[255,216,255],`${team}/${filename} must exist and contain JPEG data`);
  }
});

test('each team uses its own image, then the matching neutral image',()=>{
  for(const team of TEAM_IDS)for(const [kind,filename]of Object.entries(QUEST_PHOTO_FILES)) {
    const sources=questPhotoSources(team,kind);
    assert.equal(sources[0],`/images/quest/${team}/${filename}`);
    assert.equal(sources[1],`/images/quest/neutral/${filename}`);
    assert.ok(sources[2].startsWith('/images/landing/cards/'));
  }
});

test('a neutral visitor never receives an arbitrary team image',()=>{
  for(const kind of Object.keys(QUEST_PHOTO_FILES)) {
    const sources=questPhotoSources(null,kind);
    assert.equal(sources.length,2);
    assert.ok(sources[0].startsWith('/images/quest/neutral/'));
    assert.ok(sources[1].startsWith('/images/landing/cards/'));
  }
});
