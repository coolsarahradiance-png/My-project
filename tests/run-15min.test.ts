import { it } from 'vitest'
import { passes } from './helpers'

it('все 20 тем проходятся до конца: по 15 минут', () => passes('по 15 минут', 4, 0.1, 15), 120000)
