// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/shared/lib/api.ts'
import { ProfilePage } from '@/features/auth/components/profile-page.tsx'
import { definirSessao, sessaoAtual } from '@/features/auth/session.ts'

vi.mock('@/shared/lib/api.ts', () => ({
  ApiError: class ApiError extends Error {},
  api: vi.fn(),
}))

const mockApi = vi.mocked(api)

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('ProfilePage', () => {
  it('keeps preferences form hidden when loading fails, then allows retry', async () => {
    mockApi
      .mockRejectedValueOnce(new Error('API indisponível'))
      .mockResolvedValueOnce({ id: 'u1', nome: 'Ana', email: 'ana@example.com', telefone: null, perfil: 'PRODUTOR', contaGoogle: false })

    render(<ProfilePage />)

    expect(await screen.findByRole('alert')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Salvar alterações' })).toBeNull()
    expect(mockApi).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('button', { name: 'Salvar alterações' })).not.toBeNull()
    expect(mockApi).toHaveBeenCalledTimes(2)
    expect(mockApi).toHaveBeenNthCalledWith(1, '/api/usuarios/me')
    expect(mockApi).toHaveBeenNthCalledWith(2, '/api/usuarios/me')
  })
  it('saves name and phone and updates the name shown in the account menu', async () => {
    definirSessao({ token: 't', usuarioId: 'u1', nome: 'Ana', email: 'ana@example.com', perfil: 'PRODUTOR' })
    mockApi
      .mockResolvedValueOnce({ id: 'u1', nome: 'Ana', email: 'ana@example.com', telefone: null, perfil: 'PRODUTOR', contaGoogle: false })
      .mockResolvedValueOnce({ id: 'u1', nome: 'Ana Souza', email: 'ana@example.com', telefone: '+5543998765432', perfil: 'PRODUTOR', contaGoogle: false })

    render(<ProfilePage />)

    fireEvent.change(await screen.findByRole('textbox', { name: 'Nome' }), { target: { value: 'Ana Souza' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Telefone (opcional)' }), { target: { value: '(43) 99876-5432' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByRole('status')).not.toBeNull()
    expect(mockApi).toHaveBeenLastCalledWith('/api/usuarios/me', {
      method: 'PUT',
      body: JSON.stringify({ nome: 'Ana Souza', telefone: '(43) 99876-5432' }),
    })
    expect(sessaoAtual()?.nome).toBe('Ana Souza')
    expect(screen.queryByText(/SMS/)).toBeNull()
    definirSessao(null)
  })
})
