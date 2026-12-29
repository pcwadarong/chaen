import { pickHandwriting } from '@/entities/guestbook/lib/pick-handwriting';

describe('pickHandwriting', () => {
  it.each([
    ['오리 귀여워요 ㅎㅎ', 'ko'],
    ['Lovely village!', 'ko'],
    ['또 올게요 🦆 (=^.^=)', 'ko'],
    ['Très joli village, j’adore !', 'fr'],
    ['Tre\u0300s joli', 'fr'],
    ['Perché no? È bello', 'fr'],
    ['Świetna wioska, dziękuję!', 'fr'],
    ['Çok güzel, teşekkür ağaç', 'fr'],
    ['また遊びに来ます。', 'ja'],
    ['風景 OK', 'ja'],
  ])('%s라면, 글자가 모두 있는 손글씨체 %s를 골라야 한다', (text, handwriting) => {
    expect(pickHandwriting(text)).toBe(handwriting);
  });

  it.each(['안녕 こんにちは', 'Привет', 'đẹp quá', '안녕 café'])(
    '한 글씨체로 다 적을 수 없는 글이라면, 글씨가 섞이지 않게 손글씨를 쓰지 않아야 한다: %s',
    text => {
      expect(pickHandwriting(text)).toBeNull();
    },
  );

  it('먼저 고를 글씨체로 다 적을 수 있다면, 그 글씨체를 골라야 한다', () => {
    expect(pickHandwriting('k', 'ja')).toBe('ja');
    expect(pickHandwriting('', 'fr')).toBe('fr');
  });

  it('먼저 고를 글씨체에 없는 글자가 있다면, 다 적을 수 있는 글씨체를 골라야 한다', () => {
    expect(pickHandwriting('perché', 'ko')).toBe('fr');
  });
});
