import { rangeError, rangeLimits } from './RangeFilter';

test('each condition becomes inclusive limits', () => {
  expect(rangeLimits({ operator: 'lte', from: 10 })).toEqual({ max: 10 });
  expect(rangeLimits({ operator: 'gte', from: 40 })).toEqual({ min: 40 });
  expect(rangeLimits({ operator: 'between', from: 10, to: 40 })).toEqual({ min: 10, max: 40 });
  expect(rangeLimits({ operator: 'lte', from: 0 })).toEqual({ max: 0 });
});

test('nothing entered means no filter', () => {
  expect(rangeLimits(undefined)).toEqual({});
  expect(rangeLimits({ operator: 'gte', from: null })).toEqual({});
  expect(rangeError('Salary', { operator: 'between' })).toBeNull();
});

test('an incomplete or reversed Between is refused', () => {
  expect(rangeError('Salary', { operator: 'between', from: 10 })).toContain('both');
  expect(rangeError('Salary', { operator: 'between', to: 10 })).toContain('both');
  expect(rangeError('Salary', { operator: 'between', from: 40, to: 10 })).toContain('cannot be more');
});
