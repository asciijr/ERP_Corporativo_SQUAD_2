import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DriveCard } from '../../../types/drive';
import { DriveLinkCard } from './DriveLinkCard';

const CARD: DriveCard = {
  id: 'card-1',
  title: 'Atas das Reuniões Gerais',
  description: 'Atas e listas de presença das RGs de 2026/2.',
  driveUrl: 'https://drive.google.com/drive/folders/ascii-atas-rg',
  category: 'GESTAO_DE_GENTE',
  createdAt: '2026-11-20T12:00:00.000Z',
  createdBy: { id: 'pres-1', name: 'Ana Carolina Souza' },
};

describe('DriveLinkCard', () => {
  it('deve exibir título, descrição, diretoria e autor do card', () => {
    render(<DriveLinkCard card={CARD} />);

    expect(screen.getByRole('heading', { name: 'Atas das Reuniões Gerais' })).toBeInTheDocument();
    expect(screen.getByText('Atas e listas de presença das RGs de 2026/2.')).toBeInTheDocument();
    expect(screen.getByText('Gestão de Gente')).toBeInTheDocument();
    expect(screen.getByText('Adicionado por Ana Carolina Souza')).toBeInTheDocument();
  });

  it('deve ser um link para o Drive que abre em nova aba com segurança', () => {
    render(<DriveLinkCard card={CARD} />);

    const link = screen.getByRole('link', {
      name: 'Abrir Atas das Reuniões Gerais no Google Drive (abre em nova aba)',
    });
    expect(link).toHaveAttribute('href', CARD.driveUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('não deve quebrar quando o card não tiver autor', () => {
    render(<DriveLinkCard card={{ ...CARD, createdBy: null }} />);

    expect(screen.getByRole('heading', { name: 'Atas das Reuniões Gerais' })).toBeInTheDocument();
    expect(screen.queryByText(/Adicionado por/)).not.toBeInTheDocument();
  });

  it('não deve exibir o botão Editar quando onEdit não for informado', () => {
    render(<DriveLinkCard card={CARD} />);

    expect(screen.queryByRole('button', { name: /Editar card/ })).not.toBeInTheDocument();
  });

  it('deve exibir o botão Editar fora do link e chamar onEdit com o card', () => {
    const onEdit = vi.fn();
    render(<DriveLinkCard card={CARD} onEdit={onEdit} />);

    const editButton = screen.getByRole('button', {
      name: 'Editar card Atas das Reuniões Gerais',
    });
    expect(editButton.closest('a')).toBeNull();

    fireEvent.click(editButton);
    expect(onEdit).toHaveBeenCalledWith(CARD);
  });
});
