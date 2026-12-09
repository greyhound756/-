import { Rng } from '../rng';

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(123);
    const b = new Rng(123);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('can resume from saved state', () => {
    const a = new Rng(7);
    a.next();
    a.next();
    const b = new Rng(a.state);
    expect(b.next()).toBe(a.next());
  });

  it('int stays within bounds', () => {
    const r = new Rng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
  });

  it('poisson mean is close to lambda', () => {
    const r = new Rng(99);
    let sum = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) sum += r.poisson(3);
    expect(sum / n).toBeGreaterThan(2.9);
    expect(sum / n).toBeLessThan(3.1);
  });
});
