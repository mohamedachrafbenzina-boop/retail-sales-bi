import { CircleAlert, Save } from 'lucide-react'
import { useState } from 'react'
import { Button } from './Button'
import { Dialog, DialogFooter } from './Dialog'
import { SelectField, TextField } from './Field'

// Same rule as CODE in backend/schemas.py.
const CODE = /^[A-Za-z0-9._-]+$/

// Create or edit one record (a store, a product, a data source, a published dashboard).
// fields: [{ name, label, required?, code?, hint?, mono?, options?: [[value, label]], suggestions?: [text] }]
// onSave(values) calls the API; if it throws, the dialog stays open and shows why.
export function RecordDialog({ title, description, fields, initial = {}, saveLabel = 'Save', saveIcon = Save, onSave, onClose }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.name, initial[f.name] ?? f.options?.[0][0] ?? ''])),
  )
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const found = {}
    for (const { name, label, required, code } of fields) {
      const value = values[name].trim()
      if (required && !value) found[name] = `${label} is required.`
      else if (code && !CODE.test(value)) found[name] = 'No spaces. Use letters, numbers, dots, dashes or underscores.'
    }
    setErrors(found)
    setProblem('')
    if (Object.keys(found).length) {
      form.elements[Object.keys(found)[0]].focus()
      return
    }
    setSaving(true)
    try {
      await onSave(Object.fromEntries(Object.entries(values).map(([name, value]) => [name, value.trim()])))
    } catch (error) {
      if (Object.keys(error.fieldErrors ?? {}).length) setErrors(error.fieldErrors)
      else setProblem(error.message)
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title={title} description={description}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="grid max-h-[65vh] gap-4 overflow-y-auto p-4">
          {problem && (
            <p className="flex items-start gap-2 rounded-md border border-negative px-3 py-2 text-sm text-negative" role="alert">
              <CircleAlert className="h-5 w-4 shrink-0" aria-hidden="true" />
              {problem}
            </p>
          )}
          {fields.map(({ name, label, hint, mono, options, suggestions }) => {
            const control = {
              name,
              label,
              hint,
              value: values[name],
              error: errors[name],
              onChange: (event) => {
                setValues((v) => ({ ...v, [name]: event.target.value }))
                setErrors((e) => ({ ...e, [name]: undefined }))
              },
            }
            if (options)
              return (
                <SelectField key={name} {...control}>
                  {options.map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </SelectField>
              )
            return (
              <div key={name}>
                <TextField {...control} mono={mono} autoComplete="off" list={suggestions && `${name}-suggestions`} />
                {suggestions && (
                  <datalist id={`${name}-suggestions`}>
                    {suggestions.map((text) => (
                      <option key={text} value={text} />
                    ))}
                  </datalist>
                )}
              </div>
            )
          })}
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" icon={saveIcon} loading={saving}>
            {saveLabel}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
