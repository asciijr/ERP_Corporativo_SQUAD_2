import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemberFormModal } from './MemberFormModal';

function renderModal(overrides: Partial<Parameters<typeof MemberFormModal>[0]> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  render(
    <MemberFormModal
      isOpen
      isPresidencia={false}
      onClose={onClose}
      onSave={onSave}
      {...overrides}
    />,
  );
  return { onSave, onClose };
}

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText('Nome completo'), {
    target: { value: '  Beatriz Costa  ' },
  });
  fireEvent.change(screen.getByLabelText('E-mail institucional'), {
    target: { value: ' Beatriz.Costa@ASCIIEJ.com.br ' },
  });
  fireEvent.change(screen.getByLabelText('Senha inicial'), { target: { value: 'Ascii@2026' } });
  fireEvent.change(screen.getByLabelText('Cargo na ASCII'), { target: { value: 'Trainee' } });
  fireEvent.change(screen.getByLabelText('Diretoria'), { target: { value: 'PROJETOS' } });
}

function optionValues(label: string): string[] {
  const select = screen.getByLabelText(label) as HTMLSelectElement;
  return Array.from(select.options)
    .filter((option) => !option.disabled || option.value !== '')
    .map((option) => option.value);
}

describe('MemberFormModal', () => {
  it('não renderiza nada quando está fechado', () => {
    const { container } = render(
      <MemberFormModal isOpen={false} isPresidencia={false} onClose={vi.fn()} onSave={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('exige nome, e-mail, senha inicial, cargo e diretoria antes de salvar', () => {
    const { onSave } = renderModal();

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Preencha nome, e-mail, senha inicial, cargo e diretoria.',
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('recusa e-mail inválido', () => {
    const { onSave } = renderModal();
    fillRequiredFields();
    fireEvent.change(screen.getByLabelText('E-mail institucional'), {
      target: { value: 'beatriz.costa' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('recusa senha inicial com menos de 6 caracteres', () => {
    const { onSave } = renderModal();
    fillRequiredFields();
    fireEvent.change(screen.getByLabelText('Senha inicial'), { target: { value: '12345' } });

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'A senha inicial precisa ter pelo menos 6 caracteres.',
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('oferece os cargos e as diretorias do sistema', () => {
    renderModal();

    expect(optionValues('Cargo na ASCII')).toEqual(['Diretor', 'Assessor', 'Trainee']);
    expect(optionValues('Diretoria')).toEqual([
      'FINANCEIRO',
      'PROJETOS',
      'COMERCIAL',
      'MARKETING',
      'GESTAO_DE_PESSOAS',
      'A DEFINIR',
    ]);
  });

  it('para a Presidência, oferece os três níveis de acesso', () => {
    renderModal({ isPresidencia: true });

    expect(optionValues('Nível de acesso no sistema')).toEqual([
      'MEMBRO',
      'DIRETOR',
      'PRESIDENCIA',
    ]);
  });

  it('para Diretores, só permite cadastrar com nível MEMBRO, como a API', () => {
    renderModal({ isPresidencia: false });

    expect(optionValues('Nível de acesso no sistema')).toEqual(['MEMBRO']);
    expect(
      screen.getByText('Só a Presidência cadastra membros com nível de Diretoria ou Presidência.'),
    ).toBeInTheDocument();
  });

  it('adiciona tags de proficiência com Enter ou pelo botão, sem repetir, e permite remover', () => {
    renderModal();
    const skillInput = screen.getByLabelText('Proficiências');

    fireEvent.change(skillInput, { target: { value: ' React ' } });
    fireEvent.keyDown(skillInput, { key: 'Enter' });
    fireEvent.change(skillInput, { target: { value: 'TypeScript' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar proficiência' }));
    fireEvent.change(skillInput, { target: { value: 'react' } });
    fireEvent.keyDown(skillInput, { key: 'Enter' });

    expect(screen.getByRole('button', { name: 'Remover React' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remover TypeScript' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remover react' })).not.toBeInTheDocument();
    expect(skillInput).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Remover React' }));
    expect(screen.queryByRole('button', { name: 'Remover React' })).not.toBeInTheDocument();
  });

  it('envia os dados limpos, com e-mail em minúsculas e sem os campos opcionais vazios', () => {
    const { onSave } = renderModal();
    fillRequiredFields();

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      name: 'Beatriz Costa',
      email: 'beatriz.costa@asciiej.com.br',
      password: 'Ascii@2026',
      roleTitle: 'Trainee',
      department: 'PROJETOS',
      accessLevel: 'MEMBRO',
      skills: [],
    });
  });

  it('envia nível de acesso, squad, dados acadêmicos e proficiências quando preenchidos', () => {
    const { onSave } = renderModal({ isPresidencia: true });
    fillRequiredFields();
    fireEvent.change(screen.getByLabelText('Nível de acesso no sistema'), {
      target: { value: 'DIRETOR' },
    });
    fireEvent.change(screen.getByLabelText('Squad'), { target: { value: ' Squad 2 ' } });
    fireEvent.change(screen.getByLabelText('Curso'), {
      target: { value: 'Bacharelado em Ciência da Computação' },
    });
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: '3º Período' } });
    const skillInput = screen.getByLabelText('Proficiências');
    fireEvent.change(skillInput, { target: { value: 'React' } });
    fireEvent.keyDown(skillInput, { key: 'Enter' });

    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(onSave).toHaveBeenCalledWith({
      name: 'Beatriz Costa',
      email: 'beatriz.costa@asciiej.com.br',
      password: 'Ascii@2026',
      roleTitle: 'Trainee',
      department: 'PROJETOS',
      accessLevel: 'DIRETOR',
      squadName: 'Squad 2',
      course: 'Bacharelado em Ciência da Computação',
      semester: '3º Período',
      skills: ['React'],
    });
  });

  it('mostra o erro devolvido pela API', () => {
    renderModal({
      errorMessage: 'Já existe um membro cadastrado com o mesmo e-mail, CPF ou matrícula UFU.',
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Já existe um membro cadastrado com o mesmo e-mail, CPF ou matrícula UFU.',
    );
  });

  it('oferece a opção "Outros" no curso e envia esse valor no cadastro', () => {
    const { onSave } = renderModal();
    fillRequiredFields();

    expect(optionValues('Curso')).toContain('Outros');
    fireEvent.change(screen.getByLabelText('Curso'), { target: { value: 'Outros' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar membro' }));

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ course: 'Outros' }));
  });
});
