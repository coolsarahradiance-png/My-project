import { it } from 'vitest'
import { passes } from './helpers'

it('темы 1–10 проходятся до конца: по 15 минут', () => passes('по 15 минут', 4, 0.1, 15), 120000)
