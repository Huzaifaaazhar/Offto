import type { Day, Expense, Split, Stop, Trip } from '@/data/types';
import { ME, moveTicketCost, settle } from '@/store/selectors';
import { useApp } from '@/store';

const stop = (id: string, cost: number, split?: Split, currency?: string): Stop => ({ id, title: id, durationMin: 0, cost, currency, category: 'other', split });
const trip = (stops: Stop[], people: string[], extra: Partial<Trip> = {}): Trip => ({
  id: 't', title: 'T', destination: '', currency: 'USD', budget: 0, people,
  days: [{ id: 'd', stops } as Day], expenses: [], createdAt: 0, updatedAt: 0, ...extra,
});
const exp = (amount: number, split?: Split, currency?: string): Expense => ({ id: `e${amount}`, title: 'x', amount, currency, category: 'food', split });

describe('settle', () => {
  it('splits a cost I paid evenly, so each friend owes their share', () => {
    const s = settle(trip([stop('dinner', 90, { paidBy: ME, among: [ME, 'Ali', 'Sara'] })], ['Ali', 'Sara']));
    expect(s.net).toEqual({ You: 60, Ali: -30, Sara: -30 });
    expect(s.transfers).toEqual(expect.arrayContaining([{ from: 'Ali', to: ME, amount: 30 }, { from: 'Sara', to: ME, amount: 30 }]));
    expect(s.shared).toBe(90);
  });
  it('nets costs paid by different people into the fewest payments', () => {
    const s = settle(trip([
      stop('taxi', 30, { paidBy: ME, among: [ME, 'Ali'] }),
      stop('hotel', 100, { paidBy: 'Ali', among: [ME, 'Ali'] }),
    ], ['Ali']));
    // You paid 30, owe 65; Ali paid 100, owes 65.
    expect(s.net).toEqual({ You: -35, Ali: 35 });
    expect(s.transfers).toEqual([{ from: ME, to: 'Ali', amount: 35 }]);
  });
  it('is settled when everyone paid their own share', () => {
    const s = settle(trip([
      stop('a', 10, { paidBy: ME, among: [ME, 'Ali'] }),
      stop('b', 10, { paidBy: 'Ali', among: [ME, 'Ali'] }),
    ], ['Ali']));
    expect(s.transfers).toEqual([]);
  });
  it('ignores costs that are not shared and zero-cost items', () => {
    const s = settle(trip([stop('solo', 50), stop('free', 0, { paidBy: ME, among: [ME, 'Ali'] })], ['Ali']));
    expect(s.shared).toBe(0);
    expect(s.transfers).toEqual([]);
  });
  it('converts with the typed rate and lists a currency with no rate instead of guessing', () => {
    const t = trip([stop('eur', 100, { paidBy: ME, among: [ME, 'Ali'] }, 'EUR'), stop('gbp', 40, { paidBy: ME, among: [ME, 'Ali'] }, 'GBP')], ['Ali'], { rates: { EUR: 1.1 } });
    const s = settle(t);
    expect(s.shared).toBe(110);
    expect(s.transfers).toEqual([{ from: 'Ali', to: ME, amount: 55 }]);
    expect(s.unconverted).toEqual({ GBP: 40 });
  });
  it('shares expenses as well as planned stops', () => {
    const t = trip([], ['Ali'], { expenses: [exp(20, { paidBy: 'Ali', among: [ME, 'Ali'] })] });
    expect(settle(t).transfers).toEqual([{ from: ME, to: 'Ali', amount: 10 }]);
  });
  it('conserves money: the nets always add up to zero, even with uneven thirds', () => {
    const s = settle(trip([stop('a', 100, { paidBy: ME, among: [ME, 'Ali', 'Sara'] })], ['Ali', 'Sara']));
    expect(Object.values(s.net).reduce((a, b) => a + b, 0)).toBeCloseTo(0, 1);
    expect(s.transfers.reduce((a, t) => a + t.amount, 0)).toBeCloseTo(66.67, 1);
  });
  it('treats someone who is no longer on the trip as you, and drops them from the split', () => {
    const s = settle(trip([stop('a', 60, { paidBy: 'Gone', among: ['Gone', ME, 'Ali'] })], ['Ali']));
    expect(s.paid[ME]).toBe(60);
    expect(s.net).toEqual({ You: 30, Ali: -30 });
  });
  it('carries the split with a ticket price that moves to another leg', () => {
    const split: Split = { paidBy: ME, among: [ME, 'Ali'] };
    const out: Stop = { ...stop('out', 800, split), kind: 'flight', flight: { from: 'A', to: 'B', ticket: 'k', leg: 'out' } };
    const back: Stop = { ...stop('back', 0), kind: 'flight', flight: { from: 'B', to: 'A', ticket: 'k', leg: 'back' } };
    const t = moveTicketCost({ ...trip([out, back], ['Ali']) }, [out]);
    expect(t.days[0].stops.find((s) => s.id === 'back')?.split).toEqual(split);
  });
});

describe('people actions', () => {
  const id = 'trip-split';
  beforeEach(() => useApp.getState().resetAll());
  it('adds friends once, ignoring case, and refuses "You"', () => {
    useApp.setState({ trips: [trip([], [], { id })] });
    expect(useApp.getState().addPerson(id, '  Ali ')).toBe(true);
    expect(useApp.getState().addPerson(id, 'ali')).toBe(false);
    expect(useApp.getState().addPerson(id, 'you')).toBe(false);
    expect(useApp.getState().addPerson(id, '   ')).toBe(false);
    expect(useApp.getState().trips[0].people).toEqual(['Ali']);
  });
  it('removing a friend cleans every split and hands what they paid back to you', () => {
    const t = trip([stop('a', 60, { paidBy: 'Ali', among: [ME, 'Ali', 'Sara'] }), stop('b', 10, { paidBy: ME, among: ['Ali'] })], ['Ali', 'Sara'], { id, expenses: [exp(9, { paidBy: 'Ali', among: ['Ali', ME] })] });
    useApp.setState({ trips: [t] });
    useApp.getState().removePerson(id, 'Ali');
    const after = useApp.getState().trips[0];
    expect(after.people).toEqual(['Sara']);
    expect(after.days[0].stops[0].split).toEqual({ paidBy: ME, among: [ME, 'Sara'] });
    expect(after.days[0].stops[1].split).toBeUndefined(); // nobody left to share with
    expect(after.expenses[0].split).toEqual({ paidBy: ME, among: [ME] });
  });
  it('saves and clears a day journal', () => {
    useApp.setState({ trips: [trip([], [], { id })] });
    useApp.getState().setDayJournal(id, 'd', 'Rained all day, loved it');
    expect(useApp.getState().trips[0].days[0].journal).toBe('Rained all day, loved it');
    useApp.getState().setDayJournal(id, 'd', '   ');
    expect(useApp.getState().trips[0].days[0].journal).toBeUndefined();
  });
});
