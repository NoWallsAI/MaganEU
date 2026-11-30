// Reusable checkbox — used for row selection (bulk archive/unarchive/export).
// Supports an `indeterminate` visual state for "some selected" headers.
export default function Checkbox({ checked = false, indeterminate = false, onChange, title, ariaLabel }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      ref={el => { if (el) el.indeterminate = !checked && indeterminate }}
      onChange={onChange}
      title={title}
      aria-label={ariaLabel}
      style={{
        width: 16,
        height: 16,
        cursor: 'pointer',
        accentColor: 'var(--blue)',
        verticalAlign: 'middle',
        margin: 0,
      }}
    />
  )
}
