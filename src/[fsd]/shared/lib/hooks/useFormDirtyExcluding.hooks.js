import { useMemo } from 'react';

import { useFormikContext } from 'formik';

const dropNulls = (_key, value) => (value === null ? undefined : value);

/**
 * Custom hook that checks if form is dirty, excluding specified fields.
 * Useful for fields that are managed separately (e.g., is_pinned via pin/unpin API).
 */
export const useFormDirtyExcluding = (excludedFields = ['is_pinned']) => {
  const { dirty: isFormDirty, values, initialValues } = useFormikContext();

  const isDirty = useMemo(() => {
    if (!isFormDirty) return false;

    // Remove excluded fields from comparison
    const omitFields = (obj, fields) => {
      if (!obj || typeof obj !== 'object') return obj;

      const result = {};
      Object.keys(obj).forEach(key => {
        if (!fields.includes(key)) {
          result[key] = obj[key];
        }
      });
      return result;
    };

    const currentValuesFiltered = omitFields(values, excludedFields);
    const initialValuesFiltered = omitFields(initialValues, excludedFields);

    // Compare all fields except excluded ones; a field cleared to null equals one never set (auth switch back)
    return (
      JSON.stringify(currentValuesFiltered, dropNulls) !== JSON.stringify(initialValuesFiltered, dropNulls)
    );
  }, [isFormDirty, values, initialValues, excludedFields]);

  return isDirty;
};
