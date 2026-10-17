import { useState, useCallback } from 'react';
import { MarkdownAction } from '@a-mdui/core';

export function useMarkdownState(initialValues: Record<string, unknown> = {}) {
  const [values, setValues] = useState<Record<string, unknown>>(initialValues);

  const handleValuesChange = useCallback((newValues: Record<string, unknown>) => {
    setValues(prev => ({ ...prev, ...newValues }));
  }, []);

  const handleAction = useCallback((action: MarkdownAction) => {
    if (action.trigger.assignments) {
      const parsed: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(action.trigger.assignments)) {
        if (v === 'true') parsed[k] = true;
        else if (v === 'false') parsed[k] = false;
        else if (!isNaN(Number(v)) && v !== '') parsed[k] = Number(v);
        else parsed[k] = v;
      }
      setValues(prev => ({ ...prev, ...parsed }));
    }
  }, []);

  return {
    values,
    setValues,
    handleValuesChange,
    handleAction
  };
}
