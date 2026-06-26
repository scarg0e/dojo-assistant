'use strict';

const events = new Map();

function createEvent(name) {
  const key = name.toLowerCase();
  if (events.has(key)) {
    const err = new Error('Event already exists');
    err.code = 'EVENT_EXISTS';
    throw err;
  }
  const event = { name, status: 'open', players: [] };
  events.set(key, event);
  return event;
}

function getEvent(name) {
  return events.get(name.toLowerCase()) ?? null;
}

function addPlayer(eventName, player) {
  const event = getEvent(eventName);
  if (!event) {
    const err = new Error('Event not found');
    err.code = 'EVENT_NOT_FOUND';
    throw err;
  }
  if (event.status !== 'open') {
    const err = new Error('Event is not open');
    err.code = 'EVENT_CLOSED';
    throw err;
  }
  if (event.players.some(p => p.discordId === player.discordId)) {
    const err = new Error('Player already joined');
    err.code = 'ALREADY_JOINED';
    throw err;
  }
  event.players.push(player);
  return event;
}

function startEvent(eventName) {
  const event = getEvent(eventName);
  if (!event) {
    const err = new Error('Event not found');
    err.code = 'EVENT_NOT_FOUND';
    throw err;
  }
  if (event.status !== 'open') {
    const err = new Error('Event is not open');
    err.code = 'EVENT_CLOSED';
    throw err;
  }
  event.status = 'started';
  return event;
}

function _reset() {
  events.clear();
}

module.exports = { createEvent, getEvent, addPlayer, startEvent, _reset };
