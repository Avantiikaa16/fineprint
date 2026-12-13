"use client";
/** A blank in the sentence: a real <select>, sized to the words it holds. */
export function Pick({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  const text = options.find(([k]) => k === value)?.[1] ?? "";
  return (
    <span className="pick">
      <span aria-hidden>{text}</span>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
    </span>
  );
}
