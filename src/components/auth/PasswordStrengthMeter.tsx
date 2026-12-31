'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';

interface PasswordStrengthMeterProps {
  password: string;
}

const SCORE_BAR_COLORS: Record<number, string> = {
  1: 'bg-[#F43F5E]',
  2: 'bg-[#F59E0B]',
  3: 'bg-[#FF9100]',
  4: 'bg-[#10B981]',
};

const SCORE_TEXT_COLORS: Record<number, string> = {
  1: 'text-[#F43F5E]',
  2: 'text-[#F59E0B]',
  3: 'text-[#FF9100]',
  4: 'text-[#10B981]',
};

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password }) => {
  if (!password) return null;

  const result = evaluatePasswordStrength(password);
  const activeBarColor = SCORE_BAR_COLORS[result.score] || 'bg-[#20222A]';
  const activeTextColor = SCORE_TEXT_COLORS[result.score] || 'text-[#A1A1AA]';

  return (
    <div
      data-testid="password-strength-meter"
      className="rounded-lg bg-[#111216] border border-[#20222A] p-3 space-y-2.5 font-sans"
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[#A1A1AA]">Password strength</span>
        <span className={`font-semibold ${activeTextColor}`}>{result.label}</span>
      </div>

      <div className="flex gap-1.5">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
              i < result.score ? activeBarColor : 'bg-[#20222A]'
            }`}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
        {result.rules.map((rule) => (
          <div key={rule.id} className="flex items-center gap-1.5 text-[11px]">
            {rule.met ? (
              <Check className="w-3 h-3 text-[#10B981] shrink-0" />
            ) : (
              <Circle className="w-3 h-3 text-[#71717A] shrink-0" />
            )}
            <span className={rule.met ? 'text-[#F5F5F5]' : 'text-[#71717A]'}>
              {rule.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PasswordStrengthMeter;
