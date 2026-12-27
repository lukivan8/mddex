import { useEffect, useState } from "react";
import { MAX_POWER, parsePower } from "./power";
import "./power.css";

export function PowerInput({
  power,
  onChange,
  max = MAX_POWER,
}: {
  power: number;
  max?: number;
  onChange: (power: number) => void;
}) {
  const [draft, setDraft] = useState(String(power));
  useEffect(() => setDraft(String(power)), [power]);
  return (
    <label className="catalog-power">
      <span>Power</span>
      <input
        type="number"
        min={1}
        max={max}
        step={1}
        inputMode="numeric"
        value={draft}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          if (/^\d+$/.test(next)) {
            const parsed = parsePower(next);
            if (String(parsed) === next && parsed <= max && parsed !== power)
              onChange(parsed);
          }
        }}
        onBlur={() => setDraft(String(power))}
      />
    </label>
  );
}
