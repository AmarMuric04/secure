# Forms

How every form validates, submits and shows errors. Read before building or changing a form. Moved verbatim from CLAUDE.md.

Every form behaves the same:

- Simple checks (required fields, email shape, length, strength, match) run
  as you type. Show them as a `FieldChecklist` (neutral, then ticked; never
  red while typing) or, where a list doesn't fit, as the `hint` of
  `FormError`. The submit button stays disabled until they pass, and
  `handleSubmit` returns early when they don't (Enter and ⌘S still submit).
- Server errors (wrong password, breached, wrong code) render in
  `FormError` placed directly above the submit row. `FormError` always
  reserves two lines, so nothing shifts when an error appears. No toasts for
  form errors.
- Never clear an input after a failed submit. Editing any field clears the
  error (`mutation.reset()`). A wrong unlock password is selected
  (`isSelectedOnInvalid`) so retyping replaces it.
