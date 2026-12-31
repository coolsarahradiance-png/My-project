import { it } from 'vitest'
import { passes } from './helpers'

it('темы 1–10 проходятся до конца: без ошибок', () => passes('без ошибок', 1, 0, 10), 120000)
