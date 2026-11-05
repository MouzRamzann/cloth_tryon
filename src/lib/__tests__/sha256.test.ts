import { sha256Hex, utf8Encode } from '../sha256';

describe('sha256Hex', () => {
  it('matches the standard test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  // Reference digests produced with Node's crypto.createHash('sha256').
  it.each([
    ['a'.repeat(55), '9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318'],
    ['a'.repeat(56), 'b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a'],
    ['a'.repeat(64), 'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb'],
    ['a'.repeat(1000), '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3'],
    ['café ☕ 👗', '93f8d02dbc352c7685d1d943de68e1b85bbc3ef0f6f96724b4b11122e2994e2e'],
  ])('handles block boundaries and unicode (%#)', (input, digest) => {
    expect(sha256Hex(input)).toBe(digest);
  });

  it('encodes UTF-8 including 2-, 3- and 4-byte sequences', () => {
    expect(Array.from(utf8Encode('off-white é 中 😀'))).toEqual([
      111, 102, 102, 45, 119, 104, 105, 116, 101, 32, 195, 169, 32, 228, 184, 173, 32, 240, 159,
      152, 128,
    ]);
  });
});
