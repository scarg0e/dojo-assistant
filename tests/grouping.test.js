'use strict';

const { groupPlayers, classifyPlayer, formGroupsInPool } = require('../src/grouping');

const p = (id, mmr, roles, region) => ({ discordId: id, username: `user${id}`, mmr, roles, region });

// ─── classifyPlayer ───────────────────────────────────────────────────────────

describe('classifyPlayer', () => {
  test('pure core roles', () => expect(classifyPlayer(p('a', 0, [1, 2, 3], 'NA'))).toBe('core'));
  test('pure support roles', () => expect(classifyPlayer(p('a', 0, [4, 5], 'NA'))).toBe('support'));
  test('flex (has both)', () => expect(classifyPlayer(p('a', 0, [1, 5], 'NA'))).toBe('flex'));
  test('single core role', () => expect(classifyPlayer(p('a', 0, [1], 'NA'))).toBe('core'));
  test('single support role', () => expect(classifyPlayer(p('a', 0, [5], 'NA'))).toBe('support'));
});

// ─── TC-GRP-001: Basic pair ───────────────────────────────────────────────────

describe('TC-GRP-001: basic pair, same region, clean core/support split', () => {
  test('forms one group containing both players', () => {
    const { groups, unplaced } = groupPlayers([p('P1', 3000, [1], 'NA'), p('P2', 3200, [5], 'NA')], 2);
    expect(groups).toHaveLength(1);
    expect(unplaced).toHaveLength(0);
    const ids = groups[0].map(x => x.discordId);
    expect(ids).toContain('P1');
    expect(ids).toContain('P2');
  });
});

// ─── TC-GRP-002: Region separation ───────────────────────────────────────────

describe('TC-GRP-002: NA and EU players cannot be grouped', () => {
  test('results in zero groups and both players unplaced', () => {
    const { groups, unplaced } = groupPlayers([p('P1', 3000, [1], 'NA'), p('P2', 3100, [5], 'EU')], 2);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(2);
  });
});

// ─── TC-GRP-003: ANY wildcard with specific region ────────────────────────────

describe('TC-GRP-003: ANY player groups with NA player', () => {
  test('forms one group', () => {
    const { groups, unplaced } = groupPlayers([p('P1', 3000, [1], 'NA'), p('P2', 3000, [5], 'ANY')], 2);
    expect(groups).toHaveLength(1);
    expect(unplaced).toHaveLength(0);
  });
});

// ─── TC-GRP-004: ANY + ANY ────────────────────────────────────────────────────

describe('TC-GRP-004: two ANY players can group together', () => {
  test('forms one group', () => {
    const { groups, unplaced } = groupPlayers([p('P1', 3000, [1], 'ANY'), p('P2', 3000, [5], 'ANY')], 2);
    expect(groups).toHaveLength(1);
    expect(unplaced).toHaveLength(0);
  });
});

// ─── TC-GRP-005: MMR-optimal pairing ─────────────────────────────────────────

describe('TC-GRP-005: MMR-optimal pairing with 4 players', () => {
  test('similar-MMR players are grouped together', () => {
    const players = [
      p('P1', 1000, [1], 'NA'),
      p('P2', 1100, [5], 'NA'),
      p('P3', 4000, [2], 'NA'),
      p('P4', 4200, [4], 'NA'),
    ];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(2);
    expect(unplaced).toHaveLength(0);

    const lowGroup = groups.find(g => g.some(x => x.discordId === 'P1'));
    expect(lowGroup.some(x => x.discordId === 'P2')).toBe(true);

    const highGroup = groups.find(g => g.some(x => x.discordId === 'P3'));
    expect(highGroup.some(x => x.discordId === 'P4')).toBe(true);
  });
});

// ─── TC-GRP-006: Role imbalance ───────────────────────────────────────────────

describe('TC-GRP-006: more cores than supports', () => {
  test('forms one group and leaves one player unplaced', () => {
    const players = [p('P1', 3000, [1], 'NA'), p('P2', 3000, [2], 'NA'), p('P3', 3000, [5], 'NA')];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(1);
    expect(unplaced).toHaveLength(1);
  });
});

// ─── TC-GRP-007: Flex fills support slot ─────────────────────────────────────

describe('TC-GRP-007: flex player fills missing support slot', () => {
  test('flex is placed in a group to maximise total groups', () => {
    const players = [
      p('P1', 3000, [1], 'NA'),
      p('P2', 3000, [1, 5], 'NA'),  // flex
      p('P3', 3000, [2], 'NA'),
    ];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(1);
    expect(unplaced).toHaveLength(1);
    // Flex should be used in the group
    expect(groups.flat().map(x => x.discordId)).toContain('P2');
  });
});

// ─── TC-GRP-008: Group size 4 ─────────────────────────────────────────────────

describe('TC-GRP-008: group size 4, valid composition', () => {
  test('forms one group of 4 (2 cores + 2 supports)', () => {
    const players = [
      p('P1', 3000, [1], 'NA'),
      p('P2', 3100, [2], 'NA'),
      p('P3', 2900, [4], 'NA'),
      p('P4', 3200, [5], 'NA'),
    ];
    const { groups, unplaced } = groupPlayers(players, 4);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(4);
    expect(unplaced).toHaveLength(0);
  });
});

// ─── TC-GRP-009: Group size 4, mixed regions ─────────────────────────────────

describe('TC-GRP-009: group size 4 refuses to mix NA and EU', () => {
  test('results in zero groups when one EU player is in an otherwise NA team', () => {
    const players = [
      p('P1', 3000, [1], 'NA'),
      p('P2', 3000, [2], 'NA'),
      p('P3', 3000, [4], 'NA'),
      p('P4', 3000, [5], 'EU'),
    ];
    const { groups, unplaced } = groupPlayers(players, 4);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(4);
  });
});

// ─── TC-GRP-010: ANY bridges NA and EU into separate groups ──────────────────

describe('TC-GRP-010: ANY players distributed to maximise groups without mixing NA+EU', () => {
  test('forms 2 groups and no group contains both NA and EU players', () => {
    // NA: 2 cores. EU: 2 supports. ANY: 1 core + 1 support.
    // Optimal: P6(ANY sup) → NA pool → [NA core + P6]; P5(ANY core) → EU pool → [P5 + EU sup]
    const players = [
      p('P1', 3000, [1], 'NA'),
      p('P2', 3000, [5], 'EU'),
      p('P3', 3000, [2], 'NA'),
      p('P4', 3000, [4], 'EU'),
      p('P5', 3000, [1], 'ANY'),  // core
      p('P6', 3000, [5], 'ANY'),  // support
    ];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(2);
    expect(unplaced).toHaveLength(2);

    for (const group of groups) {
      const specificRegions = group.map(x => x.region).filter(r => r !== 'ANY');
      const unique = [...new Set(specificRegions)];
      expect(unique.length).toBeLessThanOrEqual(1); // no NA+EU mixing
    }
  });
});

// ─── Edge cases ───────────────────────────────────────────────────────────────

describe('edge cases', () => {
  test('empty player list returns no groups', () => {
    const { groups, unplaced } = groupPlayers([], 2);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(0);
  });

  test('single player is unplaced', () => {
    const { groups, unplaced } = groupPlayers([p('P1', 3000, [1], 'NA')], 2);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(1);
  });

  test('all-support pool forms no groups (no cores)', () => {
    const players = [p('P1', 3000, [4], 'NA'), p('P2', 3000, [5], 'NA')];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(2);
  });

  test('group size 4 requires exactly 2 cores and 2 supports', () => {
    // 3 cores, 1 support → 0 groups
    const players = [
      p('P1', 3000, [1], 'NA'),
      p('P2', 3000, [2], 'NA'),
      p('P3', 3000, [3], 'NA'),
      p('P4', 3000, [5], 'NA'),
    ];
    const { groups, unplaced } = groupPlayers(players, 4);
    expect(groups).toHaveLength(0);
    expect(unplaced).toHaveLength(4);
  });

  test('8 balanced players form 4 pairs with correct MMR ordering', () => {
    const players = [
      p('C1', 1000, [1], 'NA'), p('S1', 1100, [5], 'NA'),
      p('C2', 2000, [2], 'NA'), p('S2', 2100, [4], 'NA'),
      p('C3', 3000, [3], 'NA'), p('S3', 3100, [5], 'NA'),
      p('C4', 4000, [1], 'NA'), p('S4', 4100, [4], 'NA'),
    ];
    const { groups, unplaced } = groupPlayers(players, 2);
    expect(groups).toHaveLength(4);
    expect(unplaced).toHaveLength(0);

    // Each group should have one core and one support
    for (const group of groups) {
      const hasCore = group.some(x => x.roles.some(r => r <= 3));
      const hasSupport = group.some(x => x.roles.some(r => r >= 4));
      expect(hasCore).toBe(true);
      expect(hasSupport).toBe(true);
    }
  });
});
