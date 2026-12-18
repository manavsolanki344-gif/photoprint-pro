interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  onReset?: () => void;
  defaultValue?: number;
}

export default function SliderControl({
  label, value, min, max, step = 1, unit = '', onChange, onReset, defaultValue
}: SliderControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</label>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-500 font-mono tabular-nums">{value}{unit}</span>
          {onReset && defaultValue !== undefined && value !== defaultValue && (
            <button
              onClick={onReset}
              className="text-[10px] text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 font-semibold uppercase tracking-wider"
            >
              Reset
            </button>
          )}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </div>
  );
}
