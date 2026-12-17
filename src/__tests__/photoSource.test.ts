import { photoSource } from '@/data/localPhotos';

describe('photoSource', () => {
  it('sends a descriptive User-Agent for Wikimedia photos on native', () => {
    const s = photoSource('https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/X.jpg/960px-X.jpg');
    expect(s).toEqual({ uri: expect.stringContaining('wikimedia.org'), headers: { 'User-Agent': expect.stringMatching(/^Offto\//) } });
  });
  it('leaves other hosts and unknown local refs as plain uris', () => {
    expect(photoSource('https://example.com/a.jpg')).toEqual({ uri: 'https://example.com/a.jpg' });
    expect(photoSource('local:nope:0')).toEqual({ uri: 'local:nope:0' });
  });
  it('the User-Agent carries no personal details', () => {
    const s = photoSource('https://upload.wikimedia.org/a.jpg') as { headers: Record<string, string> };
    expect(s.headers['User-Agent']).not.toMatch(/@|gmail|huzaifa|azhar/i);
  });
});
