/**
 * Tests del scrubbing de Sentry. Lo importante no es que Sentry funcione,
 * sino que ningún dato personal salga del dispositivo si se configura.
 */
const { scrubText, scrubEvent } = require('../src/services/observability/sentry');

describe('scrubText', () => {
  test('elimina referencias catastrales urbanas de 20 caracteres', () => {
    expect(scrubText('Fallo en 1234567VK4713F0001AB')).not.toContain('1234567VK4713F0001AB');
  });

  test('elimina referencias catastrales rústicas', () => {
    expect(scrubText('ref 40059A02305051')).toContain('[referencia catastral]');
  });

  test('elimina DNI y NIE', () => {
    expect(scrubText('DNI 12345678Z')).toBe('DNI [documento]');
    expect(scrubText('NIE X1234567L')).toBe('NIE [documento]');
  });

  test('elimina pares de coordenadas', () => {
    expect(scrubText('en 41.7645, -2.4790 hay un error')).toBe('en [coordenadas] hay un error');
  });

  test('deja intacto un texto sin datos personales', () => {
    expect(scrubText('Error de red al consultar el Catastro')).toBe(
      'Error de red al consultar el Catastro'
    );
  });
});

describe('scrubEvent', () => {
  test('borra el usuario y limpia mensaje y excepción', () => {
    const event = scrubEvent({
      message: 'Fallo con 1234567VK4713F0001AB',
      user: { id: 'abc', email: 'x@y.z' },
      exception: { values: [{ value: 'Coords 41.7645, -2.4790' }] },
    });
    expect(event.user).toBeUndefined();
    expect(event.message).toContain('[referencia catastral]');
    expect(event.exception.values[0].value).toBe('Coords [coordenadas]');
  });

  test('filtra tags con datos de fincas', () => {
    const event = scrubEvent({
      tags: { refCat: '40059A02305051', screen: 'home', lat: '41.7', version: '3.2.0' },
    });
    expect(event.tags).toEqual({ screen: 'home', version: '3.2.0' });
  });

  test('limpia los breadcrumbs', () => {
    const event = scrubEvent({
      breadcrumbs: [{ message: 'abrió 40059A02305051', data: { url: 'x?dni=12345678Z' } }],
    });
    expect(event.breadcrumbs[0].message).toBe('abrió [referencia catastral]');
    expect(event.breadcrumbs[0].data.url).toBe('x?dni=[documento]');
  });

  test('es idempotente ante eventos vacíos o nulos', () => {
    expect(scrubEvent(null)).toBeNull();
    expect(scrubEvent(undefined)).toBeUndefined();
  });
});
