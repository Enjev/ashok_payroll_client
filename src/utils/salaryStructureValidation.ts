/**
 * Validation shared by the Add and Edit salary category modals, mirroring the server rules:
 * at least one component, no repeated variable, every row complete, percentages in (0, 100],
 * fixed amounts above 0, and the PERCENTAGE rows together at most 100.
 */
export const validateSalaryStructures = (structures: any[] | undefined | null): string[] => {
    const errors: string[] = [];

    if (!structures || structures.length === 0) {
        errors.push("At least one salary structure is required");
        return errors;
    }

    const variableIds = structures.map((s) => s.variableId).filter((id) => id !== undefined && id !== null);
    if (variableIds.length !== new Set(variableIds).size) {
        errors.push("Duplicate variables are not allowed in salary structures");
    }

    const incomplete = structures.filter((s) => !s.variableId || !s.value || !s.valueType);
    if (incomplete.length > 0) {
        errors.push("All salary structures must have a variable, a value type and a value");
    }

    const invalidValues = structures.filter(
        (s) => s.value && (parseFloat(s.value) <= 0 || (s.valueType === "PERCENTAGE" && parseFloat(s.value) > 100)),
    );
    if (invalidValues.length > 0) {
        errors.push("Percentages must be between 0 and 100 and fixed amounts must be greater than 0");
    }

    const totalPercentage = structures
        .filter((s) => s.valueType === "PERCENTAGE")
        .reduce((sum, s) => sum + (parseFloat(s.value) || 0), 0);
    if (totalPercentage > 100) {
        errors.push(`Total percentage (${totalPercentage.toFixed(2)}%) exceeds 100%. Please adjust the values.`);
    }

    return errors;
};
