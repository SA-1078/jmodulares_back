import { groupColors } from '../products-facets.helper';

describe('groupColors', () => {
  it('agrupa los tonos por su primera palabra y los ordena', () => {
    expect(
      groupColors([
        { nombre: 'Negro Mate', hex: '#111111' },
        { nombre: 'negro obsidiana', hex: '#000000' },
        { nombre: 'Azul/Gris', hex: '#0000ff' },
        { nombre: ' ', hex: '#ffffff' },
      ]),
    ).toEqual([
      { nombre: 'Azul', hex: '#0000ff' },
      { nombre: 'Negro', hex: '#111111' },
    ]);
  });
});
