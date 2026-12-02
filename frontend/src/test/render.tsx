import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { App } from '../App'
import { AuthProvider } from '../auth/AuthProvider'

/** Uygulamayı verilen adreste, MSW sahte API'siyle açar. */
export function uygulamayiAc(adres = '/') {
  const user = userEvent.setup()
  const sonuc = render(
    <MemoryRouter initialEntries={[adres]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  )
  return { user, ...sonuc }
}
