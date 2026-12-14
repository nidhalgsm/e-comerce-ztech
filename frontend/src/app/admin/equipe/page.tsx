'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { errorText, useAdmin, useAdminData } from '@/components/admin/use-admin';
import {
  Drawer,
  Label,
  PageHeader,
  Skeleton,
  Table,
  TextInput,
  inputClass,
  shortDate,
  td,
  th,
} from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/field';

interface Member {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  role: 'client' | 'employe' | 'gerant';
  created_at: string;
}

export default function TeamPage() {
  const { call, toast, userId } = useAdmin();
  const { data, setData, error, reload } = useAdminData<Member[]>('/team');
  const [form, setForm] = useState<{
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    role: 'employe' | 'gerant';
  } | null>(null);
  const [err, setErr] = useState('');

  const create = async () => {
    if (!form) return;
    try {
      await call('/team', { method: 'POST', body: form });
      toast('Compte créé');
      setForm(null);
      reload();
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const changeRole = async (m: Member, role: Member['role']) => {
    if (role === 'client' && !window.confirm(`Retirer l’accès au back-office à ${m.first_name ?? m.email} ?`))
      return;
    try {
      await call(`/team/${m.id}`, { method: 'PATCH', body: { role } });
      setData(
        (d) =>
          d &&
          (role === 'client'
            ? d.filter((x) => x.id !== m.id)
            : d.map((x) => (x.id === m.id ? { ...x, role } : x))),
      );
      toast('Rôle modifié');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Équipe"
        subtitle="Les employés gèrent les commandes, les messages et les clients. Le gérant a accès à tout."
      >
        <Button
          size="sm"
          onClick={() => {
            setErr('');
            setForm({ email: '', password: '', first_name: '', last_name: '', role: 'employe' });
          }}
        >
          <Plus className="size-4" /> Ajouter un membre
        </Button>
      </PageHeader>
      {error && <Alert>{error}</Alert>}
      {!data ? (
        <Skeleton />
      ) : (
        <Table minWidth={640}>
          <thead>
            <tr>
              <th scope="col" className={th}>
                Nom
              </th>
              <th scope="col" className={th}>
                E-mail
              </th>
              <th scope="col" className={th}>
                Depuis
              </th>
              <th scope="col" className={th}>
                Rôle
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((m) => (
              <tr key={m.id}>
                <td className={`${td} font-medium`}>
                  {[m.first_name, m.last_name].filter(Boolean).join(' ') || '—'}
                  {m.id === userId && <span className="text-muted"> (vous)</span>}
                </td>
                <td className={`${td} break-all`}>{m.email}</td>
                <td className={`${td} text-muted`}>{shortDate(m.created_at)}</td>
                <td className={td}>
                  {m.id === userId ? (
                    <span className="font-semibold">Gérant</span>
                  ) : (
                    <select
                      aria-label={`Rôle de ${m.email}`}
                      value={m.role}
                      onChange={(e) => changeRole(m, e.target.value as Member['role'])}
                      className={`${inputClass} h-10 w-44`}
                    >
                      <option value="employe">Employé</option>
                      <option value="gerant">Gérant</option>
                      <option value="client">Retirer l’accès</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Drawer
        open={Boolean(form)}
        title="Ajouter un membre"
        onClose={() => setForm(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setForm(null)}>
              Annuler
            </Button>
            <Button onClick={create}>Créer le compte</Button>
          </>
        }
      >
        {form && (
          <div className="flex flex-col gap-4">
            {err && <Alert>{err}</Alert>}
            <p className="text-muted text-sm">
              Si un client a déjà un compte avec cet e-mail, il reçoit simplement l’accès au back-office.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput
                id="t-fn"
                label="Prénom"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
              <TextInput
                id="t-ln"
                label="Nom"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
            <TextInput
              id="t-mail"
              label="E-mail"
              type="email"
              required
              autoComplete="off"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <TextInput
              id="t-pass"
              label="Mot de passe provisoire"
              hint="8 caractères minimum · à communiquer à la personne, qui pourra le changer"
              type="password"
              autoComplete="new-password"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="t-role">Rôle</Label>
              <select
                id="t-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as 'employe' | 'gerant' })}
                className={inputClass}
              >
                <option value="employe">Employé (commandes, messages, clients)</option>
                <option value="gerant">Gérant (accès complet)</option>
              </select>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
