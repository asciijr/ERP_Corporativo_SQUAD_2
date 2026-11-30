import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DriveCardFormModal } from './DriveCardFormModal';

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
    expect(values).toEqual(['PRESIDENCIA', 'RH', 'FINANCEIRO', 'PROJETOS', 'COMERCIAL', 'GERAL']);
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
});
