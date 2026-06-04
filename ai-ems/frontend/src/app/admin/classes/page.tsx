'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, Layers, Search } from 'lucide-react';
import api from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Table, Td, Th } from '@/components/ui/table';

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: 'student' | 'teacher' | 'admin';
  studentId?: string;
  department?: string;
  level?: number | null;
  programme?: string;
  status: 'active' | 'suspended';
}

const departmentOptions = [
  { label: 'All Departments', value: '' },
  { label: 'SWE', value: 'SWE' },
  { label: 'CSN', value: 'CSN' },
  { label: 'MKT', value: 'MKT' },
  { label: 'LT', value: 'LT' },
  { label: 'MIDWIFERY', value: 'MIDWIFERY' },
  { label: 'NURSING', value: 'NURSING' },
  { label: 'LAB TECHNOLOGY', value: 'LAB TECHNOLOGY' },
];

const levelOptions = [
  { label: 'All Levels', value: '' },
  { label: 'Level 100', value: '100' },
  { label: 'Level 200', value: '200' },
  { label: 'Level 300', value: '300' },
];

export default function AdminClassAssignmentPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roleFilter, setRoleFilter] = useState('student');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [editForm, setEditForm] = useState({ department: '', level: '', programme: '', status: 'active' });
  const [modalOpen, setModalOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchUsers = async ({ quiet = false }: { quiet?: boolean } = {}) => {
    if (quiet) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams();
      params.set('role', roleFilter);
      if (search) params.set('search', search);
      if (departmentFilter) params.set('department', departmentFilter);
      if (levelFilter) params.set('level', levelFilter);
      const response = await api.get(`/api/users?${params.toString()}`);
      setUsers(response.data.users || []);
    } catch (error) {
      console.error('Failed to load class assignment users', error);
      setUsers([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const classSummary = useMemo(() => {
    const byDepartment = users.reduce<Record<string, number>>((acc, user) => {
      const key = user.department || 'Unassigned';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const byLevel = users.reduce<Record<string, number>>((acc, user) => {
      const key = user.level ? `Level ${user.level}` : 'Unassigned';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    return { byDepartment, byLevel };
  }, [users]);

  const openEditModal = (user: UserRecord) => {
    setSelectedUser(user);
    setEditForm({
      department: user.department || '',
      level: user.level ? String(user.level) : '',
      programme: user.programme || '',
      status: user.status,
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelectedUser(null);
    setFormError('');
  };

  const handleSave = async () => {
    if (!selectedUser) return;
    setFormLoading(true);
    setFormError('');

    try {
      const response = await api.put(`/api/users/${selectedUser.id}`, {
        department: editForm.department || undefined,
        level: editForm.level ? Number(editForm.level) : undefined,
        programme: editForm.programme || undefined,
        status: editForm.status,
      });
      setUsers((current) =>
        current.map((user) => (user.id === selectedUser.id ? response.data.user : user))
      );
      closeModal();
    } catch (error: any) {
      setFormError(error.response?.data?.error || 'Failed to save class assignment.');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
            <Layers className={`h-3.5 w-3.5 text-cyan-500 ${refreshing ? 'animate-pulse' : ''}`} />
            {refreshing ? 'Syncing' : 'Class assignment'}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">Class Assignment</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">Assign students and teachers to departments, levels, and programmes from one admin interface.</p>
        </div>

        <div className="grid w-full max-w-2xl gap-3 sm:grid-cols-4">
          <Select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            options={[
              { label: 'Students', value: 'student' },
              { label: 'Teachers', value: 'teacher' },
            ]}
          />
          <Select
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
            options={departmentOptions}
          />
          <Select
            value={levelFilter}
            onChange={(event) => setLevelFilter(event.target.value)}
            options={levelOptions}
          />
          <div className="flex gap-2">
            <Input
              placeholder="Search by name or ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="flex-1"
            />
            <Button variant="outline" size="icon" onClick={() => fetchUsers({ quiet: true })}>
              <Search className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-600">Total {roleFilter === 'student' ? 'Students' : 'Teachers'}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-black tracking-tight text-slate-950">{users.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-600">Departments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(classSummary.byDepartment).map(([key, count]) => (
                <div key={key} className="flex items-center justify-between text-sm text-slate-700">
                  <span>{key}</span>
                  <span className="font-semibold text-slate-950">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-600">Levels</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(classSummary.byLevel).map(([key, count]) => (
                <div key={key} className="flex items-center justify-between text-sm text-slate-700">
                  <span>{key}</span>
                  <span className="font-semibold text-slate-950">{count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-600">Active / Suspended</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm text-slate-700">
                <span>Active</span>
                <span className="font-semibold text-slate-950">{users.filter((user) => user.status === 'active').length}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-700">
                <span>Suspended</span>
                <span className="font-semibold text-slate-950">{users.filter((user) => user.status === 'suspended').length}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-semibold">Class assignment roster</CardTitle>
            <p className="text-sm text-slate-500">Edit department, level, and programme assignments in one place.</p>
          </div>
          <Button variant="ghost" onClick={() => fetchUsers({ quiet: true })}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Email</Th>
                <Th>Role</Th>
                <Th>Department</Th>
                <Th>Level</Th>
                <Th>Programme</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <Td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading roster...
                  </Td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <Td colSpan={8} className="py-12 text-center text-slate-400">
                    No users match the selected filters.
                  </Td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="transition hover:bg-slate-50">
                    <Td>{user.name}</Td>
                    <Td>{user.email}</Td>
                    <Td>
                      <Badge className={user.role === 'student' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}>
                        {user.role}
                      </Badge>
                    </Td>
                    <Td>{user.department || 'Unassigned'}</Td>
                    <Td>{user.level ? `Level ${user.level}` : 'Unassigned'}</Td>
                    <Td>{user.programme || 'Unassigned'}</Td>
                    <Td>
                      <Badge className={user.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>
                        {user.status}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEditModal(user)}>
                        <Search className="h-4 w-4" />
                      </Button>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <Modal open={modalOpen} title={selectedUser ? `Assign class for ${selectedUser.name}` : 'Assign class'} onClose={closeModal}>
        <div className="space-y-4">
          <Select
            value={editForm.department}
            onChange={(event) => setEditForm((current) => ({ ...current, department: event.target.value }))}
            options={departmentOptions}
          />
          <Select
            value={editForm.level}
            onChange={(event) => setEditForm((current) => ({ ...current, level: event.target.value }))}
            options={levelOptions}
          />
          <Input
            placeholder={selectedUser?.role === 'teacher' ? 'Teaching programme or subject' : 'Programme'}
            value={editForm.programme}
            onChange={(event) => setEditForm((current) => ({ ...current, programme: event.target.value }))}
          />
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
            <Button onClick={handleSave} disabled={formLoading}>{formLoading ? 'Saving...' : 'Save assignment'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
