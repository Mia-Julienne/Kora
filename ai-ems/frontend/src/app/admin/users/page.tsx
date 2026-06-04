'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Layers, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import api from '@/lib/api';
import type { User } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Table, Td, Th } from '@/components/ui/table';

type DialogMode = 'create' | 'edit' | 'reset' | null;

const defaultCreateForm = {
  name: '',
  email: '',
  role: 'student',
  password: '',
  studentId: '',
  department: '',
  level: '',
  programme: '',
};

function normalizeUser(user: any): User {
  return {
    ...user,
    id: user.id || user._id,
  };
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [dialogMode, setDialogMode] = useState<DialogMode>(null);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [createForm, setCreateForm] = useState(defaultCreateForm);
  const [editForm, setEditForm] = useState({
    name: '',
    department: '',
    level: '',
    programme: '',
    status: 'active',
  });
  const [newPassword, setNewPassword] = useState('');

  const fetchUsers = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    if (quiet || users.length > 0) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await api.get('/api/users');
      setUsers(response.data.users.map(normalizeUser));
    } catch (error) {
      console.error('Failed to fetch users', error);
      if (!quiet && users.length === 0) setUsers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [users.length]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      fetchUsers({ quiet: true });
    }, 15_000);

    return () => window.clearInterval(interval);
  }, [fetchUsers]);

  const visibleUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesRole = roleFilter === 'all' || user.role === roleFilter;
      const identity = `${user.name} ${user.email} ${user.studentId || ''} ${user.department || ''} ${user.level || ''} ${user.programme || ''}`.toLowerCase();
      const matchesSearch = !query || identity.includes(query);
      return matchesRole && matchesSearch;
    });
  }, [roleFilter, search, users]);

  const counts = useMemo(
    () => ({
      total: users.length,
      students: users.filter((user) => user.role === 'student').length,
      teachers: users.filter((user) => user.role === 'teacher').length,
      suspended: users.filter((user) => user.status === 'suspended').length,
    }),
    [users]
  );

  const openCreate = () => {
    setCreateForm(defaultCreateForm);
    setSelectedUser(null);
    setFormError('');
    setDialogMode('create');
  };

  const openEdit = (user: User) => {
    setSelectedUser(user);
    setEditForm({
      name: user.name,
      department: user.department || '',
      level: user.level ? String(user.level) : '',
      programme: user.programme || '',
      status: user.status,
    });
    setFormError('');
    setDialogMode('edit');
  };

  const openAssignClass = (user: User) => {
    setSelectedUser(user);
    setEditForm({
      department: user.department || '',
      level: user.level ? String(user.level) : '',
      programme: user.programme || '',
      status: user.status,
    });
    setFormError('');
    setDialogMode('edit');
  };

  const openReset = (user: User) => {
    setSelectedUser(user);
    setNewPassword('');
    setFormError('');
    setDialogMode('reset');
  };

  const closeModal = () => {
    setDialogMode(null);
    setFormError('');
    setFormLoading(false);
  };

  const handleCreate = async () => {
    if (!createForm.name || !createForm.email || !createForm.password) {
      setFormError('Name, email, and password are required.');
      return;
    }

    if (createForm.password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticUser = normalizeUser({
      id: tempId,
      name: createForm.name.trim(),
      email: createForm.email.trim().toLowerCase(),
      role: createForm.role,
      status: 'active',
      studentId: createForm.studentId || undefined,
      department: createForm.department || undefined,
      level: createForm.level ? Number(createForm.level) : undefined,
      programme: createForm.programme || undefined,
    });

    setFormLoading(true);
    setFormError('');
    closeModal();
    setUsers((current) => [optimisticUser, ...current]);

    try {
      const response = await api.post('/api/users', {
      ...createForm,
      level: createForm.level ? Number(createForm.level) : undefined,
    });
      setUsers((current) =>
        current.map((user) => (user.id === tempId ? normalizeUser(response.data.user) : user))
      );
      fetchUsers({ quiet: true });
    } catch (error: any) {
      setUsers((current) => current.filter((user) => user.id !== tempId));
      setSelectedUser(null);
      setFormError(error.response?.data?.error || 'Failed to create user.');
      setDialogMode('create');
      setFormLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedUser) return;
    const previousUser = selectedUser;
    const updatedUser = {
      ...selectedUser,
      name: editForm.name,
      department: editForm.department || undefined,
      level: editForm.level ? Number(editForm.level) : undefined,
      programme: editForm.programme || undefined,
      status: editForm.status as User['status'],
    };

    setFormLoading(true);
    setFormError('');
    closeModal();
    setUsers((current) => current.map((user) => (user.id === selectedUser.id ? updatedUser : user)));

    try {
      const response = await api.put(`/api/users/${selectedUser.id}`, {
      ...editForm,
      level: editForm.level ? Number(editForm.level) : undefined,
    });
      setUsers((current) =>
        current.map((user) => (user.id === selectedUser.id ? normalizeUser(response.data.user) : user))
      );
      fetchUsers({ quiet: true });
    } catch (error: any) {
      setUsers((current) => current.map((user) => (user.id === previousUser.id ? previousUser : user)));
      setSelectedUser(previousUser);
      setFormError(error.response?.data?.error || 'Failed to update user.');
      setDialogMode('edit');
      setFormLoading(false);
    }
  };

  const handleDelete = async (user: User) => {
    if (!window.confirm(`Delete ${user.name}'s account? This cannot be undone.`)) return;

    setUsers((current) => current.filter((item) => item.id !== user.id));

    try {
      await api.delete(`/api/users/${user.id}`);
      fetchUsers({ quiet: true });
    } catch (error: any) {
      setUsers((current) => [user, ...current]);
      window.alert(error.response?.data?.error || 'Failed to delete user.');
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser) return;
    setFormLoading(true);
    setFormError('');

    try {
      await api.post(`/api/users/${selectedUser.id}/reset-password`, { newPassword });
      closeModal();
      fetchUsers({ quiet: true });
    } catch (error: any) {
      setFormError(error.response?.data?.error || 'Failed to reset password.');
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--secondary)]">Administration</p>
          <h2 className="mt-1 text-3xl font-semibold text-[var(--foreground)]">User management</h2>
          <p className="mt-2 text-sm text-slate-500">Create, review, update, suspend, and reset account access from one clean workspace.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Create account
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'All Users', value: counts.total },
          { label: 'Students', value: counts.students },
          { label: 'Teachers', value: counts.teachers },
          { label: 'Suspended', value: counts.suspended },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="pt-6">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold text-[var(--foreground)]">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Accounts directory</CardTitle>
            <CardDescription>Filter by role, search by identity, and maintain clean academic records.</CardDescription>
          </div>

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, or student ID"
                className="pl-9"
              />
            </div>
            <Select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              options={[
                { label: 'All roles', value: 'all' },
                { label: 'Teachers', value: 'teacher' },
                { label: 'Students', value: 'student' },
              ]}
              className="min-w-[180px]"
            />
            <Button variant="outline" size="icon" onClick={() => fetchUsers({ quiet: true })}>
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Role</Th>
                <Th>Class</Th>
                <Th>Programme</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <Td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading users...
                  </Td>
                </tr>
              ) : visibleUsers.length === 0 ? (
                <tr>
                  <Td colSpan={6} className="py-12 text-center text-slate-400">
                    No users found.
                  </Td>
                </tr>
              ) : (
                visibleUsers.map((user) => (
                  <tr key={user.id} className="transition hover:bg-slate-50">
                    <Td className="font-medium text-[var(--foreground)]">{user.name}</Td>
                    <Td>{user.email}</Td>
                    <Td>
                      <Badge
                        className={
                          user.role === 'teacher'
                            ? 'bg-blue-50 text-blue-700'
                            : user.role === 'student'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-violet-50 text-violet-700'
                        }
                      >
                        {user.role}
                      </Badge>
                    </Td>
                    <Td>
                      {user.role === 'student'
                        ? `${user.department || '—'} ${user.level ? `Level ${user.level}` : ''}`.trim()
                        : user.department || '—'}
                    </Td>
                    <Td>{user.programme || '—'}</Td>
                    <Td>
                      <Badge className={user.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>
                        {user.status}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(user)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openAssignClass(user)}>
                          <Layers className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openReset(user)}>
                          <KeyRound className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => handleDelete(user)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={dialogMode === 'create'} title="Create new account" onClose={closeModal}>
        <div className="space-y-4">
          <Select
            value={createForm.role}
            onChange={(event) => setCreateForm((current) => ({ ...current, role: event.target.value }))}
            options={[
              { label: 'Student', value: 'student' },
              { label: 'Teacher', value: 'teacher' },
            ]}
          />
          <Input placeholder="Full name" value={createForm.name} onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))} />
          <Input placeholder="Email address" type="email" value={createForm.email} onChange={(event) => setCreateForm((current) => ({ ...current, email: event.target.value }))} />
          <Input placeholder="Temporary password" type="password" value={createForm.password} onChange={(event) => setCreateForm((current) => ({ ...current, password: event.target.value }))} />

          {createForm.role === 'student' ? (
            <>
              <Input placeholder="Student ID" value={createForm.studentId} onChange={(event) => setCreateForm((current) => ({ ...current, studentId: event.target.value }))} />
              <Select
                value={createForm.department}
                onChange={(event) => setCreateForm((current) => ({ ...current, department: event.target.value }))}
                options={[
                  { label: 'Select Department', value: '' },
                  { label: 'SWE', value: 'SWE' },
                  { label: 'CSN', value: 'CSN' },
                  { label: 'MKT', value: 'MKT' },
                  { label: 'LT', value: 'LT' },
                  { label: 'MIDWIFERY', value: 'MIDWIFERY' },
                  { label: 'NURSING', value: 'NURSING' },
                  { label: 'LAB TECHNOLOGY', value: 'LAB TECHNOLOGY' },
                ]}
              />
              <Select
                value={createForm.level}
                onChange={(event) => setCreateForm((current) => ({ ...current, level: event.target.value }))}
                options={[
                  { label: 'Select Level', value: '' },
                  { label: 'Level 100', value: '100' },
                  { label: 'Level 200', value: '200' },
                  { label: 'Level 300', value: '300' },
                ]}
              />
              <Input placeholder="Programme" value={createForm.programme} onChange={(event) => setCreateForm((current) => ({ ...current, programme: event.target.value }))} />
            </>
          ) : (
            <>
              <Input placeholder="Teaching Department (e.g., Mathematics, Physics)" value={createForm.programme} onChange={(event) => setCreateForm((current) => ({ ...current, programme: event.target.value }))} />
            </>
          )}

          {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button onClick={handleCreate} disabled={formLoading}>{formLoading ? 'Creating...' : 'Create account'}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={dialogMode === 'edit'} title={`Edit account${selectedUser ? ` - ${selectedUser.name}` : ''}`} onClose={closeModal}>
        <div className="space-y-4">
          <Input value={editForm.name} onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))} />
          {selectedUser?.role === 'student' && (
            <>
              <Select
                value={editForm.department}
                onChange={(event) => setEditForm((current) => ({ ...current, department: event.target.value }))}
                options={[
                  { label: 'Select Department', value: '' },
                  { label: 'SWE', value: 'SWE' },
                  { label: 'CSN', value: 'CSN' },
                  { label: 'MKT', value: 'MKT' },
                  { label: 'LT', value: 'LT' },
                  { label: 'MIDWIFERY', value: 'MIDWIFERY' },
                  { label: 'NURSING', value: 'NURSING' },
                  { label: 'LAB TECHNOLOGY', value: 'LAB TECHNOLOGY' },
                ]}
              />
              <Select
                value={editForm.level}
                onChange={(event) => setEditForm((current) => ({ ...current, level: event.target.value }))}
                options={[
                  { label: 'Select Level', value: '' },
                  { label: 'Level 100', value: '100' },
                  { label: 'Level 200', value: '200' },
                  { label: 'Level 300', value: '300' },
                ]}
              />
              <Input placeholder="Programme" value={editForm.programme} onChange={(event) => setEditForm((current) => ({ ...current, programme: event.target.value }))} />
            </>
          )}
          {selectedUser?.role === 'teacher' && (
            <>
              <Input placeholder="Teaching subject" value={editForm.programme} onChange={(event) => setEditForm((current) => ({ ...current, programme: event.target.value }))} />
            </>
          )}
          <Select
            value={editForm.status}
            onChange={(event) => setEditForm((current) => ({ ...current, status: event.target.value }))}
            options={[
              { label: 'Active', value: 'active' },
              { label: 'Suspended', value: 'suspended' },
            ]}
          />

          {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button onClick={handleEdit} disabled={formLoading}>{formLoading ? 'Saving...' : 'Save changes'}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={dialogMode === 'reset'} title={`Reset password${selectedUser ? ` - ${selectedUser.name}` : ''}`} onClose={closeModal}>
        <div className="space-y-4">
          <Input type="password" placeholder="Minimum 6 characters" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          {formError && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</div>}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button onClick={handleResetPassword} disabled={formLoading}>{formLoading ? 'Resetting...' : 'Reset password'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
