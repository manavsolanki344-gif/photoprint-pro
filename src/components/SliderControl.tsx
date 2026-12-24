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

export default function SliderControl({ label, value, min, max, step = 1, unit = '', onChange, onReset, defaultValue }: SliderControlProps) {
  return (
    <div className="slider">
      <div className="slider__row">
        <label className="slider__label">{label}</label>
        <div className="slider__meta">
          <span className="slider__value">{value}{unit}</span>
          {onReset && defaultValue !== undefined && value !== defaultValue && (
            <button className="slider__reset" onClick={onReset}>Reset</button>
          )}
        </div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
