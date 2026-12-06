import { FormEvent, KeyboardEvent, useEffect, useState } from 'react';
import { Button } from '../../atoms/Button';
import { Input } from '../../atoms/Input';
import { Select, SelectOption } from '../../atoms/Select';
import { FormField } from '../../molecules/FormField';
import { Modal } from '../Modal';
import { AccessLevel } from '../../../types/auth';
import {
  ASCII_DEPARTMENTS,
  ASCII_ROLE_TITLES,
  CreateMemberPayload,
  UNDERGRADUATE_COURSES,
  UNDERGRADUATE_SEMESTERS,
} from '../../../types/member';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

const ACCESS_LEVEL_OPTIONS: SelectOption[] = [
  { value: 'MEMBRO', label: 'Membro (acesso operacional)' },
  { value: 'DIRETOR', label: 'Diretor (gestão da diretoria e auditoria)' },
  { value: 'PRESIDENCIA', label: 'Presidência (acesso administrativo total)' },
];

const NOT_INFORMED_OPTION: SelectOption = { value: '', label: 'Não informado' };

export interface MemberFormModalProps {
  isOpen: boolean;
  /** Só a Presidência cadastra Diretoria ou Presidência (regra da API em POST /members). */
  isPresidencia: boolean;
  isSaving?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSave: (payload: CreateMemberPayload) => Promise<void> | void;
}

export function MemberFormModal({
  isOpen,
  isPresidencia,
  isSaving = false,
  errorMessage = null,
  onClose,
  onSave,
}: MemberFormModalProps) {
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [roleTitle, setRoleTitle] = useState<string>('');
  const [department, setDepartment] = useState<string>('');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('MEMBRO');
  const [squadName, setSquadName] = useState<string>('');
  const [course, setCourse] = useState<string>('');
  const [semester, setSemester] = useState<string>('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setEmail('');
      setPassword('');
      setRoleTitle('');
      setDepartment('');
      setAccessLevel('MEMBRO');
      setSquadName('');
      setCourse('');
      setSemester('');
      setSkills([]);
      setSkillDraft('');
      setValidationError(null);
    }
  }, [isOpen]);

  const addSkill = () => {
    const newSkill = skillDraft.trim();
    setSkillDraft('');
    if (!newSkill) {
      return;
    }
    setSkills((previous) =>
      previous.some((skill) => skill.toLowerCase() === newSkill.toLowerCase())
        ? previous
        : [...previous, newSkill],
    );
  };

  const handleSkillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      addSkill();
    }
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills((previous) => previous.filter((skill) => skill !== skillToRemove));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password || !roleTitle || !department) {
      setValidationError('Preencha nome, e-mail, senha inicial, cargo e diretoria.');
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setValidationError('Informe um e-mail válido.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setValidationError(
        `A senha inicial precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      );
      return;
    }

    const payload: CreateMemberPayload = {
      name: trimmedName,
      email: normalizedEmail,
      password,
      roleTitle,
      department,
      accessLevel: isPresidencia ? accessLevel : 'MEMBRO',
      skills,
    };

    const trimmedSquad = squadName.trim();
    if (trimmedSquad) {
      payload.squadName = trimmedSquad;
    }
    if (course) {
      payload.course = course;
    }
    if (semester) {
      payload.semester = semester;
    }

    await onSave(payload);
  };

  const displayedError = validationError ?? errorMessage;

  const accessLevelOptions = isPresidencia
    ? ACCESS_LEVEL_OPTIONS
    : ACCESS_LEVEL_OPTIONS.filter((option) => option.value === 'MEMBRO');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Novo membro"
      subtitle="Cargo, diretoria, nível de acesso, dados acadêmicos e proficiências"
      maxWidthClass="max-w-2xl"
    >
      {displayedError && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-danger bg-danger-100 px-3 py-2.5 text-sm font-medium text-danger"
        >
          {displayedError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="new-member-name"
            label="Nome completo"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex.: Beatriz Costa"
            autoComplete="off"
            disabled={isSaving}
          />

          <FormField
            id="new-member-email"
            type="email"
            label="E-mail institucional"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nome.sobrenome@asciiej.com.br"
            autoComplete="off"
            disabled={isSaving}
          />

          <FormField
            id="new-member-password"
            type="password"
            label="Senha inicial"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            hint={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres.`}
            autoComplete="new-password"
            disabled={isSaving}
          />

          <FormField
            id="new-member-squad"
            label="Squad"
            value={squadName}
            onChange={(event) => setSquadName(event.target.value)}
            placeholder="Ex.: Squad 2"
            disabled={isSaving}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-member-role-title" className="text-sm font-medium text-brand-navy">
              Cargo na ASCII
            </label>
            <Select
              id="new-member-role-title"
              value={roleTitle}
              onChange={(event) => setRoleTitle(event.target.value)}
              placeholder="Selecione o cargo"
              options={ASCII_ROLE_TITLES.map((role) => ({ value: role, label: role }))}
              disabled={isSaving}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-member-department" className="text-sm font-medium text-brand-navy">
              Diretoria
            </label>
            <Select
              id="new-member-department"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              placeholder="Selecione a diretoria"
              options={ASCII_DEPARTMENTS.map((dept) => ({ value: dept, label: dept }))}
              disabled={isSaving}
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label
              htmlFor="new-member-access-level"
              className="text-sm font-medium text-brand-navy"
            >
              Nível de acesso no sistema
            </label>
            <Select
              id="new-member-access-level"
              value={isPresidencia ? accessLevel : 'MEMBRO'}
              onChange={(event) => setAccessLevel(event.target.value as AccessLevel)}
              options={accessLevelOptions}
              disabled={isSaving || !isPresidencia}
              aria-describedby={isPresidencia ? undefined : 'new-member-access-level-hint'}
            />
            {!isPresidencia && (
              <p id="new-member-access-level-hint" className="text-xs text-muted">
                Só a Presidência cadastra membros com nível de Diretoria ou Presidência.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-member-course" className="text-sm font-medium text-brand-navy">
              Curso
            </label>
            <Select
              id="new-member-course"
              value={course}
              onChange={(event) => setCourse(event.target.value)}
              options={[
                NOT_INFORMED_OPTION,
                ...UNDERGRADUATE_COURSES.map((item) => ({ value: item, label: item })),
              ]}
              disabled={isSaving}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-member-semester" className="text-sm font-medium text-brand-navy">
              Período
            </label>
            <Select
              id="new-member-semester"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              options={[
                NOT_INFORMED_OPTION,
                ...UNDERGRADUATE_SEMESTERS.map((item) => ({ value: item, label: item })),
              ]}
              disabled={isSaving}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-member-skills" className="text-sm font-medium text-brand-navy">
            Proficiências
          </label>
          <div className="flex gap-2">
            <Input
              id="new-member-skills"
              value={skillDraft}
              onChange={(event) => setSkillDraft(event.target.value)}
              onKeyDown={handleSkillKeyDown}
              placeholder="Ex.: React (Enter para adicionar)"
              disabled={isSaving}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={addSkill}
              disabled={isSaving}
              aria-label="Adicionar proficiência"
            >
              Adicionar
            </Button>
          </div>
          {skills.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-2" aria-label="Proficiências adicionadas">
              {skills.map((skill) => (
                <li
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-navy"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remover ${skill}`}
                    disabled={isSaving}
                    className="cursor-pointer rounded text-muted transition-colors hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-blue"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isSaving}>
            Cadastrar membro
          </Button>
        </div>
      </form>
    </Modal>
  );
}
