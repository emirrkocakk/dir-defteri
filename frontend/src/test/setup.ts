import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { db } from '../mocks/db'
import { server } from '../mocks/server'

// findBy* varsayılan 1 sn bekler; yavaş bilgisayarda ve CI'da (dosyalar paralel koşarken) iki istek
// atan sayfalar bunu aşıp rastgele kırılıyordu. Herkeste aynı sonucu vermesi için 3 sn.
configure({ asyncUtilTimeout: 3000 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  db.sifirla()
  localStorage.clear()
  sessionStorage.clear()
})
afterAll(() => server.close())
