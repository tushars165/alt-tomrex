import { useState } from "react";
import { format, isValid, parse } from "date-fns";
import type { Matcher } from "react-day-picker";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Values are the same strings the native inputs produced, so callers' parsing and validation don't change. */
const DAY_FMT = "yyyy-MM-dd";
const toDate = (s: string) => { const d = parse(s, DAY_FMT, new Date()); return s && isValid(d) ? d : undefined; };
// The month/year dropdowns need explicit bounds, otherwise future years can't be reached.
const YEAR = new Date().getFullYear();
const FIRST_MONTH = new Date(YEAR - 100, 0);
const LAST_MONTH = new Date(YEAR + 10, 11);

type Props = {
  /** `yyyy-MM-dd`, or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  id?: string | undefined;
  placeholder?: string | undefined;
  /** Days that can't be picked, e.g. `{ before: today }`. */
  disabled?: Matcher | Matcher[] | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  className?: string | undefined;
};

export function DatePicker({ value, onChange, id, placeholder = "Pick a date", disabled, invalid, describedBy, className }: Props) {
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" aria-invalid={invalid} aria-describedby={describedBy}
          className={cn("w-full justify-start font-normal", !selected && "text-muted-foreground", className)}>
          <CalendarIcon className="h-4 w-4" />
          {selected ? format(selected, "MMM d, yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={selected} {...(selected && { defaultMonth: selected })} disabled={disabled} captionLayout="dropdown"
          startMonth={FIRST_MONTH} endMonth={LAST_MONTH}
          onSelect={(d) => { onChange(d ? format(d, DAY_FMT) : ""); setOpen(false); }} className="pointer-events-auto p-3" />
      </PopoverContent>
    </Popover>
  );
}

/** Date from the calendar plus a time box. `value` is `yyyy-MM-ddTHH:mm` (or "") like a datetime-local input. */
export function DateTimePicker({ value, onChange, id, ...rest }: Omit<Props, "placeholder">) {
  const [day = "", time = ""] = value.split("T");
  // Picking a day before a time defaults to 09:00 so the value is complete.
  const join = (d: string, t: string) => (d ? `${d}T${t || "09:00"}` : "");
  return (
    <div className="flex gap-2">
      <DatePicker {...rest} id={id} value={day} onChange={(d) => onChange(join(d, time))} className="flex-1" />
      <Input type="time" aria-label="Time" value={time} disabled={!day} className="w-32"
        onChange={(e) => onChange(join(day, e.target.value))} />
    </div>
  );
}
