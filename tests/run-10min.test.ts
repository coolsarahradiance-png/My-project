import { it } from 'vitest'
import { passes } from './helpers'

it('все 20 тем проходятся до конца: без ошибок', () => passes('без ошибок', 1, 0, 10), 120000)
