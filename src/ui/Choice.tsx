import { useId, type ReactNode } from 'react'

/** A labelled menu, for a long list of options. `children` are its options. */
export const Choice = ({ label, value, onChange, children }: { label: string; value: string | number; onChange: (value: string) => void; children: ReactNode }) => (
  <label className="key-choice">{label}
    <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
  </label>
)

interface ButtonsProps<T> { label: string; value: T; options: (readonly [T, string])[]; onChange: (value: T) => void }

/** A few short options, all in view. They are radio buttons, so that the arrow keys and screen readers work. */
export function Buttons<T extends string | number>({ label, value, options, onChange }: ButtonsProps<T>) {
  const name = useId()
  return (
    <div className="buttons" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <label key={option}><input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />{text}</label>
      ))}
    </div>
  )
}

/** The same with its label beside it, as `Choice` has. */
export const ButtonChoice = <T extends string | number>(props: ButtonsProps<T>) => (
  <div className="key-choice"><span aria-hidden="true">{props.label}</span><Buttons {...props} /></div>
)
