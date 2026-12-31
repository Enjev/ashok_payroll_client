import React from 'react';
import { Alert, Col, InputNumber, Row, Select, Typography } from 'antd';
import { formatMoney } from '../../../utils/formatMoney';

const { Text } = Typography;

/** What the MD has chosen on the final approval screen. */
export interface MdRevision {
  gradeId?: number;
  increment: number | null;
}

const gradeIdOf = (g: any): number => g.workGradeId || g.id;
const isMultiskill = (promotion: any): boolean =>
  String(promotion?.proposedSkill || '').toLowerCase() === 'multiskill';

/** Starts from what was proposed. */
export const initialRevision = (promotion: any): MdRevision => ({
  gradeId: promotion?.proposedGradeId,
  increment: Number(promotion?.proposedIncrement ?? 0),
});

/** The daily wage the revision gives. An unchanged grade keeps the wage it was proposed with. */
export const revisedWage = (promotion: any, revision: MdRevision, workGrades: any[]) => {
  const grade = workGrades.find((g) => gradeIdOf(g) === revision.gradeId);
  const base = Number(
    revision.gradeId === promotion.proposedGradeId ? promotion.proposedBaseSalary : grade?.salary
  ) || 0;
  const increment = isMultiskill(promotion)
    ? Number(revision.increment ?? 0)
    : Number(promotion.proposedIncrement ?? 0);
  return { base, increment, total: base + increment };
};

/** Only the fields the MD really changed, for the approval request. */
export const revisionPayload = (promotion: any, revision: MdRevision) => ({
  ...(revision.gradeId && revision.gradeId !== promotion.proposedGradeId && { revisedGradeId: revision.gradeId }),
  ...(isMultiskill(promotion) && revision.increment !== null
    && Number(revision.increment) !== Number(promotion.proposedIncrement ?? 0)
    && { revisedIncrement: revision.increment }),
});

/** Why the revision cannot be submitted, or null when it can. */
export const revisionError = (promotion: any, revision: MdRevision): string | null => {
  if (!revision.gradeId) return 'Please select a grade.';
  if (isMultiskill(promotion) && revision.increment === null) return 'Please enter the Multiskill increment (0 for none).';
  return null;
};

/** Grade and Multiskill increment, editable by the MD at final approval. */
export const MdRevisionFields: React.FC<{
  promotion: any;
  workGrades: any[];
  value: MdRevision;
  onChange: (next: MdRevision) => void;
}> = ({ promotion, workGrades, value, onChange }) => {
  const additional: number[] = promotion.additionalProposedGradeIds || [];
  const options = workGrades
    .filter((g) => gradeIdOf(g) === promotion.proposedGradeId
      || (g.isActive !== 0 && g.isActive !== false && Number(g.salary) > 0 && !additional.includes(gradeIdOf(g))))
    .map((g) => ({ value: gradeIdOf(g), label: `${g.grade || g.gradeName} (₹${formatMoney(g.salary, '0.00')} / day)` }));
  if (!options.some((o) => o.value === promotion.proposedGradeId)) {
    options.unshift({ value: promotion.proposedGradeId, label: promotion.proposedGradeName });
  }
  const { base, increment, total } = revisedWage(promotion, value, workGrades);

  return (
    <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: 12, marginBottom: 14 }}>
      <Text strong style={{ display: 'block', marginBottom: 8 }}>Change before approving (MD only)</Text>
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={isMultiskill(promotion) ? 14 : 24}>
          <label htmlFor="md-revised-grade" style={{ fontSize: 12 }}>Grade</label>
          <Select
            id="md-revised-grade"
            showSearch
            optionFilterProp="label"
            style={{ width: '100%' }}
            options={options}
            value={value.gradeId}
            onChange={(gradeId) => onChange({ ...value, gradeId })}
          />
        </Col>
        {isMultiskill(promotion) && (
          <Col xs={24} sm={10}>
            <label htmlFor="md-revised-increment" style={{ fontSize: 12 }}>Multiskill increment (₹/day)</label>
            <InputNumber
              id="md-revised-increment"
              min={0}
              precision={2}
              prefix="₹"
              style={{ width: '100%' }}
              value={value.increment}
              onChange={(v) => onChange({ ...value, increment: v === null ? null : Number(v) })}
            />
          </Col>
        )}
      </Row>
      <div style={{ marginTop: 10, color: '#047857' }}>
        <strong>₹{formatMoney(total)} / day</strong>
        {increment > 0 && <span style={{ fontSize: 12, marginLeft: 6 }}>(₹{formatMoney(base)} + ₹{formatMoney(increment)})</span>}
      </div>
    </div>
  );
};

/** One line saying what the MD changed; null when the request was approved as proposed. */
export const mdChangeText = (promotion: any): string | null => {
  if (!promotion?.originalGradeName) return null;
  const parts: string[] = [];
  if (promotion.originalGradeName !== promotion.proposedGradeName) {
    parts.push(`grade ${promotion.originalGradeName} → ${promotion.proposedGradeName}`);
  }
  if (Number(promotion.originalIncrement ?? 0) !== Number(promotion.proposedIncrement ?? 0)) {
    parts.push(`Multiskill increment ₹${formatMoney(promotion.originalIncrement, '0.00')} → ₹${formatMoney(promotion.proposedIncrement, '0.00')}`);
  }
  parts.push(`daily wage ₹${formatMoney(promotion.originalTotalSalary, '0.00')} → ₹${formatMoney(promotion.proposedTotalSalary, '0.00')}`);
  return `Changed by MD: ${parts.join(', ')}`;
};

export const MdChangeNote: React.FC<{ promotion: any }> = ({ promotion }) => {
  const text = mdChangeText(promotion);
  return text ? <Alert type="info" showIcon message={text} style={{ marginBottom: 24 }} /> : null;
};
