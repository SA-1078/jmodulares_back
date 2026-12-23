import { ImageStorageService } from '../image-storage.service';

const post = jest.fn();
jest.mock('axios', () => ({
  post: (...args: unknown[]): unknown => post(...args),
}));

describe('ImageStorageService con Supabase', () => {
  const env = process.env;
  const image = Buffer.from('imagen');

  beforeEach(() => {
    process.env = { ...env, SUPABASE_URL: 'https://x.supabase.co/' };
    delete process.env.SUPABASE_STORAGE_BUCKET;
    post.mockReset().mockResolvedValue({});
  });
  afterAll(() => {
    process.env = env;
  });

  it.each([
    ['nueva', 'sb_secret_prueba', undefined],
    ['heredada', 'eyJ.prueba.jwt', 'Bearer eyJ.prueba.jwt'],
  ])('envía la clave %s como corresponde', async (_type, key, bearer) => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = key;
    const saved = await new ImageStorageService().saveProductImage(
      image,
      'image/png',
    );
    const [url, body, options] = post.mock.calls[0];
    expect(url).toBe(
      `https://x.supabase.co/storage/v1/object/product-images/${saved.filename}`,
    );
    expect(body).toBe(image);
    expect(options.headers.apikey).toBe(key);
    expect(options.headers.Authorization).toBe(bearer);
    expect(options.headers['Content-Type']).toBe('image/png');
    expect(saved.url).toBe(
      `https://x.supabase.co/storage/v1/object/public/product-images/${saved.filename}`,
    );
  });

  it('informa un error si Supabase rechaza la imagen', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_prueba';
    post.mockRejectedValue(new Error('403'));
    await expect(
      new ImageStorageService().saveProductImage(image, 'image/png'),
    ).rejects.toThrow('No se pudo guardar la imagen');
  });
});
