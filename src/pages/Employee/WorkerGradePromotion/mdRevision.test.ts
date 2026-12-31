import { initialRevision, mdChangeText, revisedWage, revisionError, revisionPayload } from './mdRevision';

const grades = [
  { workGradeId: 1, grade: 'G2', salary: 510 },
  { workGradeId: 2, grade: 'G3', salary: 600 },
];
const promotion = {
  proposedGradeId: 1, proposedGradeName: 'G2', proposedSkill: 'Multiskill',
  proposedBaseSalary: 500, proposedIncrement: 50, proposedTotalSalary: 550,
};

test('an untouched revision sends nothing and keeps the proposed wage', () => {
  const r = initialRevision(promotion);
  expect(revisionPayload(promotion, r)).toEqual({});
  expect(revisedWage(promotion, r, grades).total).toBe(550);
});

test('only changed fields are sent, and the wage follows them', () => {
  const r = { gradeId: 2, increment: 75 };
  expect(revisionPayload(promotion, r)).toEqual({ revisedGradeId: 2, revisedIncrement: 75 });
  expect(revisedWage(promotion, r, grades).total).toBe(675);
  expect(revisionPayload(promotion, { gradeId: 1, increment: 0 })).toEqual({ revisedIncrement: 0 });
});

test('the increment is never sent for a worker who is not Multiskill', () => {
  const skilled = { ...promotion, proposedSkill: 'Skilled', proposedIncrement: 0 };
  expect(revisionPayload(skilled, { gradeId: 1, increment: 75 })).toEqual({});
  expect(revisedWage(skilled, { gradeId: 1, increment: 75 }, grades).total).toBe(500);
});

test('an emptied increment is refused', () => {
  expect(revisionError(promotion, { gradeId: 1, increment: null })).toContain('increment');
  expect(revisionError(promotion, initialRevision(promotion))).toBeNull();
});

test('the change line names only what changed', () => {
  expect(mdChangeText(promotion)).toBeNull();
  const text = mdChangeText({ ...promotion, originalGradeName: 'G2', originalIncrement: 40, originalTotalSalary: 540 });
  expect(text).toBe('Changed by MD: Multiskill increment ₹40.00 → ₹50.00, daily wage ₹540.00 → ₹550.00');
});
