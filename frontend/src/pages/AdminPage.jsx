import { Activity, CircleAlert, FileClock, Pencil, Save, UserPlus, Users, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Badge, LoadStatusBadge } from '../components/Badge'
import { Button } from '../components/Button'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { Dialog, DialogFooter } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { SelectField, TextField } from '../components/Field'
import { KpiCard, KpiGrid } from '../components/KpiCard'
import { PageHeader } from '../components/PageHeader'
import { useToast } from '../components/Toast'
import { ROLES } from '../config/navigation'
import { apiFetch } from '../lib/api'
import { formatDateTime, formatInteger, formatPeriod } from '../lib/format'
import { useApiData } from '../lib/useApiData'

const EMPTY_USER = { username: '', full_name: '', role: 'manager', password: '' }

// Same rules as the backend (backend/schemas.py UserCreate), checked before sending.
function validateUser(values) {
  const errors = {}
  if (values.username.trim().length < 3) errors.username = 'Username: at least 3 characters.'
  else if (!/^[A-Za-z0-9._-]+$/.test(values.username.trim()))
    errors.username = 'Username: no spaces. Use letters, numbers, dots, dashes or underscores.'
  if (!values.full_name.trim()) errors.full_name = 'Enter the person’s full name.'
  if (values.password.length < 8) errors.password = 'Password: at least 8 characters.'
  return errors
}

function NewUserForm({ onCreated }) {
  const toast = useToast()
  const [values, setValues] = useState(EMPTY_USER)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const update = (field) => (event) => {
    setValues((v) => ({ ...v, [field]: event.target.value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validateUser(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      // Never fail silently: say so, and put the cursor on the first field to fix.
      toast.error('Check the form', Object.values(found).join(' '))
      event.currentTarget.querySelector('[aria-invalid="true"]')?.focus()
      return
    }

    setSaving(true)
    try {
      const user = await apiFetch('/users', {
        method: 'POST',
        body: { ...values, username: values.username.trim(), full_name: values.full_name.trim() },
      })
      toast.success('User created', `${user.full_name} can now log in as ${ROLES[user.role]}.`)
      setValues(EMPTY_USER)
      onCreated()
    } catch (error) {
      if (error.status === 409) setErrors({ username: error.message })
      else if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else toast.error('Couldn’t create the user', error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5 lg:items-start">
      <TextField
        label="Username"
        value={values.username}
        onChange={update('username')}
        error={errors.username}
        hint="No spaces, e.g. sara.ali"
        autoComplete="off"
      />
      <TextField label="Full name" value={values.full_name} onChange={update('full_name')} error={errors.full_name} />
      <SelectField label="Role" value={values.role} onChange={update('role')} error={errors.role}>
        {Object.entries(ROLES).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Temporary password"
        type="password"
        value={values.password}
        onChange={update('password')}
        error={errors.password}
        hint="At least 8 characters."
        autoComplete="new-password"
      />
      <Button type="submit" icon={UserPlus} loading={saving} className="lg:mt-[1.625rem]">
        Add user
      </Button>
    </form>
  )
}

// R2: change a user's name or role, and optionally set a new temporary password.
function EditUserDialog({ user, isMe, onClose, onChanged }) {
  const toast = useToast()
  const [values, setValues] = useState({ full_name: user.full_name, role: user.role, password: '' })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const update = (field) => (event) => {
    setValues((v) => ({ ...v, [field]: event.target.value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    if (!values.full_name.trim()) found.full_name = 'Enter the person’s full name.'
    if (values.password && values.password.length < 8) found.password = 'Password: at least 8 characters.'
    setErrors(found)
    if (Object.keys(found).length > 0) {
      event.currentTarget.querySelector('[aria-invalid="true"]')?.focus()
      return
    }

    const changes = {}
    if (values.full_name.trim() !== user.full_name) changes.full_name = values.full_name.trim()
    if (values.role !== user.role) changes.role = values.role
    if (!Object.keys(changes).length && !values.password) {
      onClose()
      return
    }

    setSaving(true)
    try {
      if (Object.keys(changes).length) await apiFetch(`/users/${user.user_id}`, { method: 'PATCH', body: changes })
      if (values.password) {
        await apiFetch(`/users/${user.user_id}/password`, { method: 'POST', body: { password: values.password } })
      }
      const done = [Object.keys(changes).length && 'details updated', values.password && 'new password set']
      toast.success('User saved', `${values.full_name.trim()}: ${done.filter(Boolean).join(', ')}.`)
      onChanged()
      onClose()
    } catch (error) {
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else toast.error('Couldn’t save the user', error.message)
      onChanged() // the details may have saved even if the password didn't
      setSaving(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title={`Edit ${user.username}`} description="The username can’t be changed.">
      <form onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 p-5">
          <TextField label="Full name" value={values.full_name} onChange={update('full_name')} error={errors.full_name} />
          <SelectField
            label="Role"
            value={values.role}
            onChange={update('role')}
            error={errors.role}
            disabled={isMe}
            hint={isMe ? 'You can’t change your own role.' : 'Applies right away; their menu updates next time they open the app.'}
          >
            {Object.entries(ROLES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="New temporary password"
            type="password"
            value={values.password}
            onChange={update('password')}
            error={errors.password}
            hint="Leave empty to keep the current password. At least 8 characters."
            autoComplete="new-password"
          />
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" icon={Save} loading={saving}>
            Save
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}

export default function AdminPage() {
  const { user: me } = useAuth()
  const toast = useToast()
  const users = useApiData('/users')
  const loads = useApiData('/etl/loads')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)

  const userList = users.data ?? []
  const loadList = loads.data ?? []
  const activeCount = userList.filter((u) => u.is_active).length
  const problemLoads = loadList.filter((l) => l.status === 'failed' || l.status === 'partial').length

  async function toggleActive(user) {
    setBusyId(user.user_id)
    try {
      await apiFetch(`/users/${user.user_id}`, { method: 'PATCH', body: { is_active: !user.is_active } })
      toast.success(user.is_active ? 'User deactivated' : 'User reactivated', `${user.full_name} (${user.username})`)
      users.reload()
    } catch (error) {
      toast.error('Couldn’t update the user', error.message)
    } finally {
      setBusyId(null)
    }
  }

  const userColumns = [
    {
      key: 'username',
      header: 'User',
      render: (u) => (
        <div>
          <p className="font-medium">{u.full_name}</p>
          <p className="text-xs text-muted">{u.username}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (u) => <Badge tone="brand">{ROLES[u.role]}</Badge> },
    {
      key: 'is_active',
      header: 'Status',
      render: (u) => <Badge tone={u.is_active ? 'success' : 'neutral'}>{u.is_active ? 'Active' : 'Deactivated'}</Badge>,
    },
    { key: 'created_at', header: 'Created', render: (u) => formatDateTime(u.created_at), className: 'text-muted' },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      render: (u) => (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(u)} aria-label={`Edit ${u.username}`}>
            Edit
          </Button>
          {u.user_id === me.user_id ? (
            <span className="inline-flex h-8 w-[6.5rem] items-center justify-center text-xs text-subtle">You</span>
          ) : (
            <Button
              size="sm"
              variant={u.is_active ? 'danger' : 'secondary'}
              loading={busyId === u.user_id}
              onClick={() => toggleActive(u)}
              className="w-[6.5rem]"
            >
              {u.is_active ? 'Deactivate' : 'Reactivate'}
            </Button>
          )}
        </div>
      ),
    },
  ]

  const loadColumns = [
    { key: 'file_name', header: 'File', className: 'font-medium' },
    { key: 'sales_from', header: 'Sales period', render: (l) => formatPeriod(l.sales_from, l.sales_to) },
    { key: 'started_at', header: 'Imported', render: (l) => formatDateTime(l.started_at), className: 'text-muted' },
    { key: 'status', header: 'Status', render: (l) => <LoadStatusBadge status={l.status} /> },
    { key: 'rows_read', header: 'Read', align: 'right', render: (l) => formatInteger(l.rows_read) },
    { key: 'rows_loaded', header: 'Loaded', align: 'right', render: (l) => formatInteger(l.rows_loaded) },
    {
      key: 'rows_rejected',
      header: 'Rejected',
      align: 'right',
      render: (l) => <span className={l.rows_rejected ? 'font-medium text-danger' : ''}>{formatInteger(l.rows_rejected)}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Users & loads" description="Manage who can use the platform and watch data loads." />

      <KpiGrid>
        <KpiCard label="Users" icon={Users} loading={users.loading} value={formatInteger(userList.length)} detail="All accounts" />
        <KpiCard label="Active users" icon={UserCheck} loading={users.loading} value={formatInteger(activeCount)} detail={`${userList.length - activeCount} deactivated`} />
        <KpiCard label="Recent loads" icon={FileClock} loading={loads.loading} value={formatInteger(loadList.length)} detail="Last 50 files" />
        <KpiCard
          label="Loads needing attention"
          icon={problemLoads ? CircleAlert : Activity}
          loading={loads.loading}
          value={formatInteger(problemLoads)}
          detail={problemLoads ? 'Not loaded, or with rejected rows' : 'All loads healthy'}
        />
      </KpiGrid>

      <Card>
        <CardHeader title="Add a user" description="They log in with this username and the temporary password." />
        <NewUserForm onCreated={users.reload} />
      </Card>

      {editing && (
        <EditUserDialog
          key={editing.user_id}
          user={editing}
          isMe={editing.user_id === me.user_id}
          onClose={() => setEditing(null)}
          onChanged={users.reload}
        />
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Users" description="Edit names, roles and passwords. Deactivated users can’t log in." />
          {users.error ? (
            <ErrorNotice error={users.error} onRetry={users.reload} />
          ) : (
            <DataTable
              caption="Users"
              columns={userColumns}
              rows={userList}
              rowKey={(u) => u.user_id}
              loading={users.loading}
              empty={<EmptyState icon={Users} title="No users yet" />}
            />
          )}
        </Card>

        <Card>
          <CardHeader title="Load monitor" description="Every imported file, newest first." />
          {loads.error ? (
            <ErrorNotice error={loads.error} onRetry={loads.reload} />
          ) : (
            <DataTable
              caption="Data loads"
              columns={loadColumns}
              rows={loadList}
              rowKey={(l) => l.load_id}
              loading={loads.loading}
              empty={
                <EmptyState
                  icon={FileClock}
                  title="No loads yet"
                  description="When a Data Analyst imports a sales file, it shows up here with its status."
                />
              }
            />
          )}
        </Card>
      </div>
    </div>
  )
}
