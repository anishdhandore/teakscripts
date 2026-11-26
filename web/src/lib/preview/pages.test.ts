import { describe, expect, test } from 'vitest';
import { contactLink, safeLinkUrl, svgPage, svgPageCount } from './pages';

const TWO_PAGES =
  '<svg style="overflow: visible;" class="typst-doc" viewBox="0 0 612.000 1584.000" width="612.000" height="1584.000">' +
  '<g class="typst-page" transform="translate(0, 0)" data-page-width="612" data-page-height="792"></g>' +
  '<g class="typst-page" transform="translate(0, 792)" data-page-width="612" data-page-height="792"></g></svg>';

describe('svgPageCount', () => {
  test('counts Typst pages', () => {
    expect(svgPageCount(TWO_PAGES)).toBe(2);
    expect(svgPageCount('<svg></svg>')).toBe(1);
  });
});

describe('svgPage', () => {
  test('frames the requested page in the viewBox and sets its size', () => {
    const second = svgPage(TWO_PAGES, 2);
    expect(second).toContain('viewBox="0 792 612 792"');
    expect(second).toContain('width="612"');
    expect(second).toContain('height="792"');
  });
  test('keeps the first page as is apart from the frame', () => {
    expect(svgPage(TWO_PAGES, 1)).toContain('viewBox="0 0 612 792"');
  });
  test('clamps out-of-range pages', () => {
    expect(svgPage(TWO_PAGES, 9)).toContain('viewBox="0 792 612 792"');
  });
});

describe('contactLink', () => {
  test.each([
    ['jordan@example.com', 'mailto:jordan@example.com'],
    ['+1 (555) 010-0000', 'tel:+15550100000'],
    ['github.com/jordan', 'https://github.com/jordan'],
    ['https://jordan.dev', 'https://jordan.dev'],
    ['linkedin.com/in/jordan-r', 'https://linkedin.com/in/jordan-r'],
    ['San Diego, CA', null],
    ['javascript:alert(1)', null],
  ])('%s → %s', (text, url) => {
    expect(contactLink(text)).toBe(url);
  });
});

describe('safeLinkUrl', () => {
  test('allows web, email and phone links only', () => {
    expect(safeLinkUrl('https://a.com')).toBe('https://a.com/');
    expect(safeLinkUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(safeLinkUrl('javascript:alert(1)')).toBeNull();
    expect(safeLinkUrl('data:text/html,hi')).toBeNull();
    expect(safeLinkUrl('not a url')).toBeNull();
  });
});
