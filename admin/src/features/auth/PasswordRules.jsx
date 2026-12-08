import { Check, Circle } from 'lucide-react';
import { cn } from '../../lib/utils.js';
import { PASSWORD_RULES } from './auth.js';

export function PasswordRules({ value }) {
  return (
    <ul className="grid gap-1 sm:grid-cols-2">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value);
        return (
          <li key={rule.label} className={cn('flex items-center gap-1.5 text-xs transition-colors', ok ? 'text-success' : 'text-muted')}>
            {ok ? <Check className="size-3.5" /> : <Circle className="size-3.5" />}
            {rule.label}
          </li>
        );
      })}
    </ul>
  );
}
