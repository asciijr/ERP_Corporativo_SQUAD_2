import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DriveCard } from '../../../types/drive';
import { DriveCardFormModal } from './DriveCardFormModal';

const EXISTING_CARD: DriveCard = {
  id: 'card-1',
  title: 'Planilha Mestra',
  description: 'Controle geral da diretoria.',
  driveUrl: 'https://drive.google.com/drive/folders/ascii-planilha-mestra',
  category: 'PRESIDENCIA',
  createdBy: { id: 'pres-1', name: 'Ana Carolina Souza' },
};

function fillForm(values: {
  title?: string;
  description?: string;
  url?: string;
  category?: string;
}) {
  if (values.title !== undefined) {
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: values.title } });
  }
  if (values.description !== undefined) {
    fireEvent.change(screen.getByLabelText('Descrição'), {
      target: { value: values.description },
    });
  }
  if (values.url !== undefined) {
    fireEvent.change(screen.getByLabelText('Link do Google Drive'), {
      target: { value: values.url },
    });
  }
  if (values.category !== undefined) {
    fireEvent.change(screen.getByLabelText('Diretoria'), { target: { value: values.category } });
  }
}

describe('DriveCardFormModal', () => {
  it('não deve renderizar nada quando estiver fechado', () => {
    render(<DriveCardFormModal isOpen={false} onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('deve oferecer as 6 diretorias do backend como opções', () => {
    render(<DriveCardFormModal isOpen onClose={vi.fn()} onSave={vi.fn()} />);

    const select = screen.getByLabelText('Diretoria') as HTMLSelectElement;
    const values = Array.from(select.options)
      .map((option) => option.value)
      .filter((value) => value !== '');
    expect(values).toEqual([
      'PRESIDENCIA',
      'GESTAO_DE_GENTE',
      'FINANCEIRO',
      'PROJETOS',
      'COMERCIAL',
      'GERAL',
    ]);
  });

  it('deve bloquear o envio com campos vazios', () => {
    const onSave = vi.fn();
    render(<DriveCardFormModal isOpen onClose={vi.fn()} onSave={onSave} />);

    fillForm({ title: '   ', description: 'Descrição válida', url: 'https://drive.google.com/x' });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar card' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Preencha título, descrição, link e diretoria.',
    );
    expect(onSave).not.toHaveBeenCalled();
  });

  it('deve recusar link que não seja https', () => {
    const onSave = vi.fn();
    render(<DriveCardFormModal isOpen onClose={vi.fn()} onSave={onSave} />);

    fillForm({
      title: 'Atas',
      description: 'Atas das RGs',
      url: 'http://drive.google.com/drive/folders/ascii-atas-rg',
      category: 'PRESIDENCIA',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar card' }));

    expect(screen.getByRole('alert')).toHaveTextContent('O link deve começar com https://');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('deve enviar os campos sem espaços sobrando', () => {
    const onSave = vi.fn();
    render(<DriveCardFormModal isOpen onClose={vi.fn()} onSave={onSave} />);

    fillForm({
      title: '  Atas  ',
      description: '  Atas das RGs  ',
      url: '  https://drive.google.com/drive/folders/ascii-atas-rg  ',
      category: 'PRESIDENCIA',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar card' }));

    expect(onSave).toHaveBeenCalledWith({
      title: 'Atas',
      description: 'Atas das RGs',
      driveUrl: 'https://drive.google.com/drive/folders/ascii-atas-rg',
      category: 'PRESIDENCIA',
    });
  });

  it('deve exibir o erro vindo da API', () => {
    render(
      <DriveCardFormModal
        isOpen
        onClose={vi.fn()}
        onSave={vi.fn()}
        errorMessage="Você não possui permissão para realizar esta operação."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Você não possui permissão para realizar esta operação.',
    );
  });

  it('não deve oferecer exclusão no cadastro de card novo', () => {
    render(<DriveCardFormModal isOpen onClose={vi.fn()} onSave={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Novo card do Google Drive' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir card' })).not.toBeInTheDocument();
  });

  it('em modo de edição, deve vir preenchido e salvar as alterações', () => {
    const onSave = vi.fn();
    render(<DriveCardFormModal isOpen card={EXISTING_CARD} onClose={vi.fn()} onSave={onSave} />);

    expect(
      screen.getByRole('heading', { name: 'Editar card do Google Drive' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('Planilha Mestra');
    expect(screen.getByLabelText('Descrição')).toHaveValue('Controle geral da diretoria.');
    expect(screen.getByLabelText('Link do Google Drive')).toHaveValue(EXISTING_CARD.driveUrl);
    expect(screen.getByLabelText('Diretoria')).toHaveValue('PRESIDENCIA');

    fillForm({ title: '  Planilha Mestra 2026  ', category: 'GESTAO_DE_GENTE' });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(onSave).toHaveBeenCalledWith({
      title: 'Planilha Mestra 2026',
      description: 'Controle geral da diretoria.',
      driveUrl: EXISTING_CARD.driveUrl,
      category: 'GESTAO_DE_GENTE',
    });
  });

  it('em modo de edição, deve pedir confirmação antes de excluir o card', () => {
    const onDelete = vi.fn();
    render(
      <DriveCardFormModal
        isOpen
        card={EXISTING_CARD}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onDelete={onDelete}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Excluir card' }));
    expect(
      screen.getByText(
        'Tem certeza que deseja excluir este card? Esta ação não pode ser desfeita.',
      ),
    ).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Manter card' }));
    expect(screen.queryByRole('button', { name: 'Confirmar exclusão' })).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir card' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    expect(onDelete).toHaveBeenCalledWith(EXISTING_CARD);
  });
});
