import assert from 'node:assert/strict';
import { test } from 'node:test';
import { knowledgeProgressPercent } from '../src/lib/knowledgeProgress.ts';

test('missing or invalid learning totals never imply progress', () => {
  for (const progress of [undefined, {completed:0,total:0}, {completed:1,total:0}, {completed:-1,total:10}, {completed:11,total:10}, {completed:NaN,total:10}, {completed:2,total:Infinity}]) {
    assert.equal(knowledgeProgressPercent(progress), null);
  }
});
test('progress represents only the supplied actual completed/total ratio', () => {
  assert.equal(knowledgeProgressPercent({completed:0,total:8}), 0);
  assert.equal(knowledgeProgressPercent({completed:2,total:8}), 25);
  assert.equal(knowledgeProgressPercent({completed:8,total:8}), 100);
  assert.ok(Math.abs(knowledgeProgressPercent({completed:1,total:3}) - 100/3) < 1e-10);
});
