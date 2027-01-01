import { describe, expect, it } from 'vitest';
import { add, at, col, newBlock, put } from '../../src/engine/block';
import { balance, kind, Mail, openLedger, Postings } from '../../src/engine/post';

const MADE = kind('W', 'S', 'post', 'goods made'), HUNGER = kind('N', 'Z', 'word', 'persons unserved, persons charged'), LOST = kind('V', 'S', 'blow', 'goods lost');
const TO_TRUST = kind('N', 'U', 'word', 'who went without, who paid'), TO_PEOPLE = kind('N', 'P', 'word', 'hunger, sickness');

describe('messages', () => {
  it('have a class, or the run does not start', () => expect(() => kind('W', 'S', 'word', 'goods made')).toThrow(/no message/));
  it('are made in their phase and used in theirs', () => {
    const mail = new Mail();
    mail.enter('Ask');
    expect(() => mail.send(MADE, 0, 1)).toThrow(/made in Ask/);
    mail.enter('Grant'); mail.enter('Run');
    mail.send(MADE, 4, 7);
    expect(() => mail.use(mail.waiting(MADE)[0]!)).toThrow(/used in Run/);
    mail.enter('Post');
    expect(mail.use(mail.waiting(MADE)[0]!)).toMatchObject({ row: 4, amount: 7 });
    expect(mail.waiting(MADE)).toEqual([]);
    mail.enter('Live');
  });
  it('left over stop the run', () => {
    const mail = new Mail();
    mail.enter('Run'); mail.send(MADE, 4, 7); mail.enter('Post');
    expect(() => mail.enter('Live')).toThrow(/left over at Live: W to S, post: goods made, row 4/);
    const blows = new Mail();
    blows.enter('Blows'); blows.send(LOST, 0, 3);
    expect(() => blows.enter('Books')).toThrow(/left over/);
  });
  it('used twice stop the run', () => {
    const mail = new Mail();
    mail.enter('Blows'); mail.send(LOST, 0, 3);
    const m = mail.use(mail.waiting(LOST)[0]!);
    expect(() => mail.use(m)).toThrow(/used twice/);
  });
  it('sent to one who has judged stop the run', () => {
    const mail = new Mail();
    mail.enter('Post'); mail.work('N', 0); mail.send(HUNGER, 0, 1); mail.send(TO_TRUST, 0, 1);
    mail.enter('Live'); mail.work('P', 1);
    expect(() => mail.send(TO_PEOPLE, 0, 1)).toThrow(/P has already been worked/);
    mail.enter('Judge'); mail.work('U', 2); mail.use(mail.waiting(TO_TRUST)[0]!);
    expect(() => mail.send(TO_TRUST, 0, 1)).toThrow(/U has already been worked/);
    expect(() => mail.work('C', 2)).toThrow(/not worked here/);
    mail.enter('Prove'); mail.work('Z', 3); mail.use(mail.waiting(HUNGER)[0]!);
    mail.rest(); mail.enter('Blows');
  });
  it('a word nobody took by the end of the closing stops the run', () => {
    const mail = new Mail();
    mail.enter('Post'); mail.work('N', 0); mail.send(HUNGER, 0, 1); mail.enter('Live'); mail.enter('Judge'); mail.enter('Prove'); mail.rest();
    expect(() => mail.enter('Blows')).toThrow(/left over/);
  });
});

describe('the ledger', () => {
  const YARD = col('stock', 'in the yard');
  const opened = () => { const block = newBlock(); put(block, YARD, 2 * 16 + 9, 5e9); put(block, col('power', 'restart fuel, kg'), 3, 700); openLedger(block); return block; };
  it('closes over every account', () => {
    const block = opened(), p = new Postings();
    p.book(block, 'W 1 made', 9, { at: 'made' }, { at: 'yard', row: 0 }, 40);
    p.book(block, 'B 7 cement', 9, { at: 'yard', row: 2 }, { at: 'site', row: 7 }, 2_178_000_000);
    p.book(block, 'V 0', 9, { at: 'yard', row: 2 }, { at: 'lost' }, 11);
    p.book(block, 'E 3', 4, { at: 'restart', row: 3 }, { at: 'used' }, 700);
    balance(block, 0, 'Prove');
    expect(at(block, YARD, 2 * 16 + 9)).toBe(5e9 - 2_178_000_011);
    openLedger(block);
    balance(block, 1, 'Blows');
  });
  it('stops with the good, the round and the phase when a kilogram is missing', () => {
    const block = opened();
    add(block, YARD, 2 * 16 + 9, -1);
    expect(() => balance(block, 12, 'Prove')).toThrow('good 9, round 12, Prove: 5000000000 kg came and 4999999999 kg are accounted for');
  });
  it('books nothing twice, nothing below nought and nothing back from the dead', () => {
    const block = opened(), p = new Postings();
    p.book(block, 'x', 9, { at: 'made' }, { at: 'yard', row: 0 }, 1);
    expect(() => p.book(block, 'x', 9, { at: 'made' }, { at: 'yard', row: 0 }, 1)).toThrow(/booked twice: x/);
    expect(() => p.book(block, 'y', 9, { at: 'yard', row: 0 }, { at: 'used' }, 2)).toThrow(/in the yard/);
    expect(() => p.book(block, 'z', 9, { at: 'lost' }, { at: 'yard', row: 0 }, 1)).toThrow(/do not come back/);
  });
});
