import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../hooks/AuthContext';
import { AuthMeResponse } from '../types/auth';
import { MemberProfile } from '../types/member';
import { MembersDirectoryPage } from './MembersDirectoryPage';

const EXISTING_MEMBER: MemberProfile = {
  id: 'member-1',
  name: 'Gabriel Ferreira',
  email: 'gabriel@asciiej.com.br',
  avatarUrl: null,
  roleTitle: 'Assessor',
  accessLevel: 'MEMBRO',
  department: 'PROJETOS',
  course: 'Bacharelado em Sistemas de Informação',
  semester: '4º Período',
  squadName: 'Squad 2',
  skills: ['TypeScript'],
  playbookProgress: 50,
  isActive: true,
};

const DIRECTOR_USER: AuthMeResponse = {
  id: 'dir-1',
  name: 'Mariana Oliveira',
  email: 'projetos@asciiej.com.br',
  roleTitle: 'Diretor',
  systemRole: 'DIRETOR',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: true,
  canAccessFinance: false,
  isMember: false,
};

const MEMBER_USER: AuthMeResponse = {
  id: 'member-1',
  name: 'Gabriel Ferreira',
  email: 'gabriel@asciiej.com.br',
  roleTitle: 'Assessor',
  systemRole: 'MEMBRO',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: false,
  canAccessFinance: false,
  isMember: true,
};

type PostResponder = (body: Record<string, unknown>) => {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

const createdResponder: PostResponder = (body) => ({
  ok: true,
  status: 201,
  json: async () => ({
    id: 'member-new',
    avatarUrl: null,
    playbookProgress: 0,
    isActive: true,
    course: null,
    semester: null,
    squadName: null,
    ...body,
    password: undefined,
  }),
});

function setupDirectory(currentUser: AuthMeResponse, respondToPost: PostResponder) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'valid-jwt-token');

  const fetchMock = vi
    .fn()
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me') && method === 'GET') {
        return { ok: true, status: 200, json: async () => currentUser };
      }

      if (url.endsWith('/members') && method === 'GET') {
        return { ok: true, status: 200, json: async () => [EXISTING_MEMBER] };
      }

      if (url.endsWith('/members') && method === 'POST') {
        return respondToPost(JSON.parse(init?.body as string) as Record<string, unknown>);
      }

      return { ok: true, status: 200, json: async () => ({}) };
    });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderPage() {
  render(
    <MemoryRouter>
      <AuthProvider>
        <MembersDirectoryPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function fillNewMemberForm() {
  fireEvent.change(screen.getByLabelText('Nome completo'), { target: { value: 'Beatriz Costa' } });
  fireEvent.change(screen.getByLabelText('E-mail institucional'), {
    target: { value: 'beatriz.costa@asciiej.com.br' },
  });
  fireEvent.change(screen.getByLabelText('Senha inicial'), { target: { value: 'Ascii@2026' } });
  fireEvent.change(screen.getByLabelText('Cargo na ASCII'), { target: { value: 'Trainee' } });
  fireEvent.change(screen.getByLabelText('Diretoria'), { target: { value: 'PROJETOS' } });
  fireEvent.change(screen.getByLabelText('Squad'), { target: { value: 'Squad 2' } });
}

describe('MembersDirectoryPage: cadastro de membro', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('não mostra o botão "Novo membro" para MEMBRO', async () => {
    setupDirectory(MEMBER_USER, createdResponder);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Gabriel Ferreira')).toBeInTheDocument();
    });

    expect(screen.queryByRole('button', { name: 'Novo membro' })).not.toBeInTheDocument();
  });

  it('para DIRETOR: cadastra via POST /members com o token e mostra o membro novo na galeria', async () => {
    const fetchMock = setupDirectory(DIRECTOR_USER, createdResponder);
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Gabriel Ferreira')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Novo membro' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fillNewMemberForm();
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    await waitFor(() => {
      expect(screen.getByText('Beatriz Costa')).toBeInTheDocument();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Gabriel Ferreira')).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      (call) => String(call[0]).endsWith('/members') && call[1]?.method === 'POST',
    );
    expect(postCall).toBeDefined();
    const headers = postCall?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer valid-jwt-token');
    expect(JSON.parse(postCall?.[1]?.body as string)).toEqual({
      name: 'Beatriz Costa',
      email: 'beatriz.costa@asciiej.com.br',
      password: 'Ascii@2026',
      roleTitle: 'Trainee',
      department: 'PROJETOS',
      accessLevel: 'MEMBRO',
      squadName: 'Squad 2',
      skills: [],
    });
  });

  it('mantém o modal aberto e mostra o erro quando a API recusa o cadastro', async () => {
    setupDirectory(DIRECTOR_USER, () => ({
      ok: false,
      status: 409,
      json: async () => ({
        statusCode: 409,
        message: 'Já existe um membro cadastrado com o mesmo e-mail, CPF ou matrícula UFU.',
        error: 'Conflict',
      }),
    }));
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Gabriel Ferreira')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Novo membro' }));
    fillNewMemberForm();
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Já existe um membro cadastrado com o mesmo e-mail, CPF ou matrícula UFU.',
      );
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('Beatriz Costa')).not.toBeInTheDocument();
  });
});
