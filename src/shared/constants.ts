// Numbers that hold for every scenario. What a scenario may vary is in its data.

/** Shown on the title screen and in the window. */
export const GAME_NAME = 'Higher Phase';
/** Seats in a lobby and delegations in a game, at most. */
export const MAX_SEATS = 10;
/** Goods shown at once; the rest fold into their sectors. */
export const MAX_GOODS_ON_SHEET = 12;
/** Goods in the campaign, at most. */
export const MAX_GOODS = 40;
/** Real time one lockstep turn stands for. Only src/net reads it: the sim counts turns. */
export const TURN_MS = 200;
/** A command is sent for this many turns after the current one. */
export const COMMAND_DELAY_TURNS = 1;
/** Peers compare state hashes every so many turns. */
export const HASH_EVERY_TURNS = 25;
/** Turns in a dispatch round at speed 1: about two minutes. */
export const TURNS_PER_ROUND = 600; // tuning
/** Shared clock speeds, as progress per turn. 0 is paused. */
export const SPEEDS = [0, 1, 2, 4] as const; // tuning
/** Raised whenever an old save or an old peer can no longer be read. */
export const PROTOCOL_VERSION = 2;
