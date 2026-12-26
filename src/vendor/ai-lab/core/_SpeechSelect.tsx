import type { LucideIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { useId } from 'react';

interface SpeechSelectProps<T extends string> {
  icon: LucideIcon;
  label: string;
  options: { value: T; label: string }[];
  value: T;
  placeholder?: string;
  onChange: (value: T) => void;
}

export default function SpeechSelect<T extends string>({
  icon: Icon,
  label,
  onChange,
  options,
  placeholder,
  value,
}: SpeechSelectProps<T>) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1.5">
      <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
      <Select
        disabled={!options.length}
        value={value}
        onValueChange={(next) => {
          const option = options.find(item => item.value === next);
          if (option)
            onChange(option.value);
        }}
      >
        <SelectTrigger
          id={id}
          className="h-11 min-w-0 gap-2 rounded-xl border-border bg-bg px-3 text-foreground transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:border-primary [&>span]:flex-1 [&>span]:text-left [&>svg]:shrink-0"
        >
          <Icon aria-hidden="true" size={16} className="text-muted-foreground" />
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent
          align="start"
          collisionPadding={10}
          className="max-h-[min(20rem,var(--radix-select-content-available-height))] rounded-xl border-border bg-card text-foreground"
        >
          {options.map(option => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="min-h-10 cursor-pointer rounded-lg pr-4 focus:bg-primary/10 focus:text-foreground data-[state=checked]:font-semibold"
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
