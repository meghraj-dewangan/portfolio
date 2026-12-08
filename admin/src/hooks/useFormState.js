import { useCallback, useState } from 'react';

/** Form values, server field errors and a "has unsaved changes" flag. */
export function useFormState(initial) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);

  // value may be a function of the previous value, for async updates such as uploads
  const set = useCallback((name, value) => {
    setValues((current) => ({
      ...current,
      [name]: typeof value === 'function' ? value(current[name]) : value,
    }));
    setDirty(true);
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }, []);

  const reset = useCallback((next) => {
    setValues(next);
    setErrors({});
    setDirty(false);
  }, []);

  return { values, errors, setErrors, set, dirty, reset };
}
