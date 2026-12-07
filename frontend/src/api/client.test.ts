import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './client'

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response>) {
  const fn = vi.fn(impl)
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => vi.unstubAllGlobals())

describe('api client', () => {
  it('sends JSON to the versioned API and returns the parsed body', async () => {
    const fetchMock = mockFetch(async () => new Response(JSON.stringify({ id: 1, name: 'Lab' }), { status: 201 }))
    const project = await api.createProject('Lab')
    expect(project).toEqual({ id: 1, name: 'Lab' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/v1/projects')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Lab', description: '' })
  })

  it('turns the backend error shape into an ApiError with details', async () => {
    mockFetch(
      async () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'topology_invalid',
              message: 'The topology has 1 problem(s).',
              details: [{ code: 'interface_already_linked', message: 'busy', entity_id: 'l9' }],
            },
          }),
          { status: 422 },
        ),
    )
    const error = await api.saveTopology(1, { version: 1, devices: [], links: [], layout: {} }).catch((e) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, code: 'topology_invalid', message: 'The topology has 1 problem(s).' })
    expect(error.details[0].entity_id).toBe('l9')
  })

  it('handles non-JSON error bodies', async () => {
    mockFetch(async () => new Response('Bad gateway', { status: 502 }))
    await expect(api.health()).rejects.toMatchObject({ status: 502, code: 'http_502' })
  })

  it('reports network failures clearly', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(api.listProjects()).rejects.toMatchObject({ status: 0, code: 'network_error' })
  })

  it('returns undefined for 204 responses', async () => {
    mockFetch(async () => new Response(null, { status: 204 }))
    await expect(api.deleteProject(3)).resolves.toBeUndefined()
  })
})
