import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { Header } from './Header';

const baseProps = {
  bagCount: 0,
  activeSection: 'home',
  onNavigate: () => {},
  onSearchClick: () => {},
  onOpenBag: () => {},
};

test('logged-out navbar keeps the login action and uses the Locapola wordmark', () => {
  const html = renderToStaticMarkup(<Header {...baseProps} authUser={null} />);
  assert.match(html, /Masuk owner\/admin/);
  assert.match(html, /locapola-logo\.svg/);
  assert.doesNotMatch(html, /href="\/account"/);
  assert.doesNotMatch(html, /Buka menu navigasi/);
  assert.doesNotMatch(html, /id="site-menu"/);
});

test('logged-in navbar replaces login with the account avatar link', () => {
  const html = renderToStaticMarkup(
    <Header
      {...baseProps}
      authUser={{
        id: 'user-1',
        name: 'Sinta Dewi',
        email: 'sinta@example.com',
        avatarUrl: 'https://cdn.example/avatar.jpg',
      }}
    />,
  );
  assert.match(html, /href="\/account"/);
  assert.match(html, /https:\/\/cdn\.example\/avatar\.jpg/);
  assert.doesNotMatch(html, /Masuk owner\/admin/);
});

test('account avatar falls back to initials when no photo is available', () => {
  const html = renderToStaticMarkup(
    <Header
      {...baseProps}
      authUser={{ id: 'user-2', name: 'Sinta Dewi', email: 'sinta@example.com' }}
    />,
  );
  assert.match(html, />SD</);
  assert.doesNotMatch(html, /Masuk owner\/admin/);
});

test('home hero navbar starts transparent and uses overlay spacing', () => {
  const html = renderToStaticMarkup(<Header {...baseProps} overlay />);
  assert.match(html, /site-header--overlay/);
  assert.match(html, /site-header--transparent/);
  assert.match(html, /bg-transparent/);
  assert.match(html, /text-chalk/);
});

test('non-home navbar stays solid at the top', () => {
  const html = renderToStaticMarkup(<Header {...baseProps} />);
  assert.doesNotMatch(html, /site-header--transparent/);
  assert.match(html, /bg-background/);
});
