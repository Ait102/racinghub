import { expect, test } from '@playwright/test';

import { mockApi } from './fixtures';

test('IMSA season: class winners, race classification and class standings', async ({ page }) => {
  await mockApi(page);
  await page.goto('./#/imsa/2026');
  await expect(page.locator('html')).toHaveAttribute('data-series', 'imsa');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('IMSA 2026');
  await expect(page.getByRole('article', { name: 'Лидеры классов' })).toContainText('GTD Pro');

  await page.getByRole('link', { name: 'Календарь', exact: true }).click();
  await expect(page.locator('.race-card')).toHaveCount(11);
  await page.locator('.race-card').first().click();
  await expect(page).toHaveURL(/#\/imsa\/2026\/race\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rolex 24 at Daytona');
  const protocol = page.getByRole('table', { name: 'Протокол гонки' });
  await expect(protocol.locator('tbody tr')).toHaveCount(60);
  await page.getByRole('group', { name: 'Класс' }).getByRole('button', { name: 'LMP2', exact: true }).click();
  await expect(protocol.locator('tbody tr').first()).toContainText('Crowdstrike Racing by APR');

  await page.getByRole('link', { name: 'Зачёты', exact: true }).click();
  await page
    .getByRole('group', { name: 'Класс GTD', exact: true })
    .getByRole('button', { name: 'Команды' })
    .click();
  await expect(page.getByRole('table', { name: 'Команды · GTD' })).toContainText('#57 Winward Racing');

  // Older seasons keep their own classes.
  await page.getByRole('combobox', { name: 'Сезон' }).selectOption('2014');
  await expect(page).toHaveURL(/#\/imsa\/2014\/standings/);
  await expect(page.getByRole('group', { name: 'Класс PC' })).toBeVisible();
  await expect(page.locator('footer')).toContainText('CC BY-SA 4.0');
});

test('IMSA entry list by class, driver profile and comparison', async ({ page }) => {
  await mockApi(page);
  await page.goto('./#/imsa/2026/teams');
  const crews = page.getByRole('table', { name: 'Команды и экипажи' });
  await expect(crews.locator('tbody tr')).toHaveCount(68);
  await page.getByRole('searchbox').fill('Triarsi');
  await expect(crews.locator('tbody tr').first()).toContainText('GTD Pro');

  await page.goto('./#/imsa/2026/drivers');
  await page.getByRole('searchbox').fill('nasr');
  await page.getByRole('table', { name: 'Пилоты' }).getByRole('link', { name: 'Felipe Nasr' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Felipe Nasr');
  await expect(page.locator('.stats')).toContainText('77');
  await expect(
    page.getByRole('table', { name: 'Complete IMSA SportsCar Championship results' }),
  ).toContainText('Porsche Penske Motorsport');

  await page.goto('./#/imsa/2026/compare?a=Felipe+Nasr&b=Jack+Aitken');
  await expect(page.getByRole('table', { name: 'Цифры из карточек статей' })).toContainText('Победы');

  await page.goto('./#/imsa/2026/race/1');
  await page.locator('.imsa-facts').getByRole('link', { name: 'Daytona International Speedway' }).click();
  await expect(page.locator('.wiki-profile-facts')).toContainText('Sports Car Course');
});

test('IMSA points after each round, class colours, emblems and sources', async ({ page }) => {
  await mockApi(page);
  await page.goto('./#/imsa/2026/standings');
  // Official totals after each round the class ran (GTP: 9 of 11).
  await expect(page.getByRole('heading', { name: 'Очки после каждого этапа' })).toBeVisible();
  await page.getByText('Таблица очков по этапам и источники').click();
  const points = page.getByRole('table', { name: 'Очки после каждого этапа' });
  await expect(points.locator('thead th')).toHaveCount(10);
  await expect(points.locator('tbody tr').first()).toContainText(/3\s020/);
  await expect(page.getByRole('link', { name: /IMSA · официальные очки/ })).toHaveAttribute(
    'href',
    /alkamelcloud\.com\/\?season=26_2026/,
  );
  await expect(page.locator('.imsa-class--gtp').first()).toHaveCSS('border-top-color', 'rgb(242, 243, 245)');

  // A team named by its number gets the make emblem of its car.
  await page
    .getByRole('group', { name: 'Класс GTP', exact: true })
    .getByRole('button', { name: 'Команды' })
    .click();
  await expect(
    page.getByRole('table', { name: 'Команды · GTP' }).locator('img[src*="cadillac"]').first(),
  ).toBeAttached();

  await page.getByRole('link', { name: 'Источники', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Источники');
  await expect(page.locator('.wiki-source-emblems')).toContainText('Acura');
});

test('IMSA race weekend timetable and present-day circuit map', async ({ page }) => {
  await mockApi(page);
  await page.goto('./#/imsa/2026/race/1');
  const schedule = page.getByRole('region', { name: 'Расписание' });
  await expect(schedule.locator('li')).toHaveCount(5);
  await expect(schedule.locator('li').last()).toContainText('Гонка');
  await expect(page.getByRole('img', { name: /Схема трассы Daytona International Speedway/ })).toBeVisible();
  await expect(page.locator('main')).toContainText('Современная конфигурация: Road Course');
});

test('IMSA race page lists practice, qualifying and race classifications', async ({ page }) => {
  await mockApi(page);
  await page.goto('./#/imsa/2026/race/1');
  const sessions = page.getByRole('region', { name: 'Результаты сессий' });
  // The longest page of the suite (season, race article and every session): slow under full load.
  await expect(sessions.getByRole('button', { name: 'Гонка' })).toHaveAttribute('aria-pressed', 'true', {
    timeout: 15_000,
  });
  await expect(sessions.locator('tbody tr').first()).toContainText('24:01:20.108');
  await sessions.getByRole('button', { name: 'Квалификация' }).click();
  await expect(sessions.locator('tbody tr')).toHaveCount(60);
});
