'use strict';

function classifyPlayer(player) {
  const isCore = player.roles.some(r => r <= 3);
  const isSupport = player.roles.some(r => r >= 4);
  if (isCore && isSupport) return 'flex';
  if (isCore) return 'core';
  return 'support';
}

// Forms balanced groups from a single region-compatible player pool.
// Returns { groups: Player[][], leftover: Player[] }
function formGroupsInPool(players, groupSize) {
  let cores = players.filter(p => classifyPlayer(p) === 'core').sort((a, b) => a.mmr - b.mmr);
  let supports = players.filter(p => classifyPlayer(p) === 'support').sort((a, b) => a.mmr - b.mmr);
  const flexes = players.filter(p => classifyPlayer(p) === 'flex').sort((a, b) => a.mmr - b.mmr);

  for (const flex of flexes) {
    if (cores.length <= supports.length) {
      cores = [...cores, flex].sort((a, b) => a.mmr - b.mmr);
    } else {
      supports = [...supports, flex].sort((a, b) => a.mmr - b.mmr);
    }
  }

  const slots = groupSize / 2; // 1 for size-2, 2 for size-4
  const groupCount = Math.min(
    Math.floor(cores.length / slots),
    Math.floor(supports.length / slots)
  );

  const groups = [];
  for (let i = 0; i < groupCount; i++) {
    groups.push([
      ...cores.slice(i * slots, (i + 1) * slots),
      ...supports.slice(i * slots, (i + 1) * slots),
    ]);
  }

  const used = groupCount * slots;
  const leftover = [...cores.slice(used), ...supports.slice(used)];

  return { groups, leftover };
}

function countGroupsInPool(players, groupSize) {
  return formGroupsInPool(players, groupSize).groups.length;
}

// Distributes ANY-region players across NA, EU, and ANY-only pools to maximise total groups.
// Brute-forces all 3^n assignments for n <= 12; greedy for larger pools.
function distributeAnyPlayers(naPool, euPool, anyPool, groupSize) {
  const n = anyPool.length;
  if (n === 0) return { naFull: naPool, euFull: euPool, anyOnly: [] };

  if (n <= 12) {
    const combinations = Math.pow(3, n);
    let bestCount = -1;
    let bestResult = null;

    for (let mask = 0; mask < combinations; mask++) {
      const naExtra = [], euExtra = [], anyOnly = [];
      let m = mask;
      for (let i = 0; i < n; i++) {
        const bucket = m % 3;
        m = Math.floor(m / 3);
        if (bucket === 0) naExtra.push(anyPool[i]);
        else if (bucket === 1) euExtra.push(anyPool[i]);
        else anyOnly.push(anyPool[i]);
      }

      const naFull = [...naPool, ...naExtra];
      const euFull = [...euPool, ...euExtra];
      const total =
        countGroupsInPool(naFull, groupSize) +
        countGroupsInPool(euFull, groupSize) +
        countGroupsInPool(anyOnly, groupSize);

      if (total > bestCount) {
        bestCount = total;
        bestResult = { naFull, euFull, anyOnly };
      }
    }

    return bestResult;
  }

  // Greedy fallback: assign each ANY player to the pool that gains the most groups
  const naFull = [...naPool];
  const euFull = [...euPool];
  const anyOnly = [];

  for (const player of anyPool) {
    const naGain = countGroupsInPool([...naFull, player], groupSize) - countGroupsInPool(naFull, groupSize);
    const euGain = countGroupsInPool([...euFull, player], groupSize) - countGroupsInPool(euFull, groupSize);
    const anyGain = countGroupsInPool([...anyOnly, player], groupSize) - countGroupsInPool(anyOnly, groupSize);
    const max = Math.max(naGain, euGain, anyGain);
    if (naGain === max) naFull.push(player);
    else if (euGain === max) euFull.push(player);
    else anyOnly.push(player);
  }

  return { naFull, euFull, anyOnly };
}

// Main entry point. Returns { groups: Player[][], unplaced: Player[] }
function groupPlayers(players, groupSize) {
  const naPool = players.filter(p => p.region === 'NA');
  const euPool = players.filter(p => p.region === 'EU');
  const anyPool = players.filter(p => p.region === 'ANY');

  const { naFull, euFull, anyOnly } = distributeAnyPlayers(naPool, euPool, anyPool, groupSize);

  const allGroups = [];
  const allLeftover = [];

  for (const pool of [naFull, euFull, anyOnly]) {
    if (pool.length === 0) continue;
    const { groups, leftover } = formGroupsInPool(pool, groupSize);
    allGroups.push(...groups);
    allLeftover.push(...leftover);
  }

  return { groups: allGroups, unplaced: allLeftover };
}

module.exports = { groupPlayers, classifyPlayer, formGroupsInPool };
