import { fmt, formatUnits, type Strings } from '@/lib/i18n';
import { MAX_VALUE, NO_CHANGE, parseNumber, unitsBetween, type Change } from '@/lib/power';
import { wholeError } from '@/lib/forms';
import { useStore } from '@/lib/store';
import { Card, Choices, Field, Txt } from './ui';

export type ChangeDraft = { change: Change['change']; oldEnd: string; newStart: string };
export const changeDraft = (c: Change = NO_CHANGE): ChangeDraft =>
  c.change === 'replaced' ? { change: c.change, oldEnd: String(c.oldEnd), newStart: String(c.newStart) } : { change: c.change, oldEnd: '', newStart: '0' };

const errorsOf = (t: Strings, d: ChangeDraft, before: number, after: number) => ({
  oldEnd: wholeError(t, d.oldEnd, 0, MAX_VALUE) ?? (parseNumber(d.oldEnd)! < before ? fmt(t.badOldEnd, { n: formatUnits(before) }) : null),
  newStart: wholeError(t, d.newStart, 0, MAX_VALUE) ?? (parseNumber(d.newStart)! > after ? fmt(t.badNewStart, { n: formatUnits(after) }) : null),
});

/** What to save, or null while a lower reading is not explained. */
export function readChange(d: ChangeDraft, before: number, after: number): Change | null {
  if (after >= before || d.change === 'none') return after >= before ? NO_CHANGE : null;
  if (d.change === 'rollover') return { ...NO_CHANGE, change: 'rollover' };
  const [oldEnd, newStart] = [parseNumber(d.oldEnd), parseNumber(d.newStart)];
  if (oldEnd === null || newStart === null || !Number.isInteger(oldEnd) || !Number.isInteger(newStart) || oldEnd > MAX_VALUE) return null;
  const change: Change = { change: 'replaced', oldEnd, newStart };
  return unitsBetween(before, after, change) === null ? null : change;
}

/** Asks why a reading is lower than the one before it. */
export function ChangeFields({ draft, onChange, before, after, tried }: {
  draft: ChangeDraft;
  onChange: (d: ChangeDraft) => void;
  before: number;
  after: number;
  tried: boolean;
}) {
  const { t } = useStore();
  const errors = errorsOf(t, draft, before, after);
  return (
    <Card tone="warnSoft">
      <Txt style={{ fontWeight: '600' }} accessibilityLiveRegion="polite">{fmt(t.lowerTitle, { n: formatUnits(before) })}</Txt>
      <Choices
        value={draft.change}
        onChange={(change) => onChange({ ...draft, change })}
        options={(['none', 'replaced', 'rollover'] as const).map((c) => ({ value: c, label: t[`change_${c}`] }))}
      />
      <Txt>{t[`changeText_${draft.change}`]}</Txt>
      {draft.change === 'replaced' && (
        <>
          <Field label={t.oldEnd} value={draft.oldEnd} onChange={(oldEnd) => onChange({ ...draft, oldEnd })} error={tried ? errors.oldEnd : null} />
          <Field label={t.newStart} value={draft.newStart} onChange={(newStart) => onChange({ ...draft, newStart })} error={tried ? errors.newStart : null} />
        </>
      )}
    </Card>
  );
}
