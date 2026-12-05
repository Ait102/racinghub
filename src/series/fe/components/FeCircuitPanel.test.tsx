import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FeCircuitPanel } from './FeCircuitPanel';

const monaco = { name: 'Circuit de Monaco', article: 'Circuit de Monaco', flag: null };

describe('FeCircuitPanel', () => {
  it('shows the confirmed full Monaco layout and credits its sources', async () => {
    render(<FeCircuitPanel season="2025-26" venue={monaco} circuit={null} article="2026 Monaco ePrix" />);

    expect(await screen.findByRole('img')).toHaveAccessibleName(
      /Circuit de Monaco: 19 поворотов, длина 3.337 км/,
    );
    expect(screen.getByRole('link', { name: 'F1DB' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Конфигурация Formula E' })).toHaveAttribute(
      'href',
      'https://www.fiaformulae.com/en/news/races/track-map-what-does-the-monaco-e-prix-circuit-look-like',
    );
  });

  it('keeps the race facts when the same venue used an unconfirmed layout', async () => {
    const { rerender } = render(
      <FeCircuitPanel season="2025-26" venue={monaco} circuit={null} article="2026 Monaco ePrix" />,
    );
    await screen.findByRole('img');
    rerender(
      <FeCircuitPanel
        season="2020-21"
        venue={monaco}
        circuit={{ location: 'Monte Carlo', course: 'Street Circuit', length: '3.320 km' }}
        description="The Formula E layout used a modified chicane."
        article="2021 Monaco ePrix"
      />,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText(/Подтверждённой схемы/)).toBeInTheDocument();
    expect(screen.getByText('3.320 km')).toBeInTheDocument();
    expect(screen.getByText(/modified chicane/)).toBeInTheDocument();
  });

  it('shows and credits the Formula E configuration at Tempelhof', async () => {
    render(
      <FeCircuitPanel
        season="2025-26"
        venue={{
          name: 'Tempelhof Airport Street Circuit',
          article: 'Tempelhof Airport Street Circuit',
          flag: null,
        }}
        circuit={null}
        article="2026 Berlin ePrix"
      />,
    );

    expect(await screen.findByRole('img')).toHaveAccessibleName(/15 поворотов, длина 2.374 км/);
    expect(screen.getByRole('link', { name: /Nasho3498/ })).toHaveAttribute(
      'href',
      'https://commons.wikimedia.org/wiki/File:Tempelhof_FE_2026.png',
    );
    expect(screen.getByRole('link', { name: 'CC BY-SA 4.0' })).toBeInTheDocument();
  });

  describe('before Formula E publishes the new season map', () => {
    const tempelhof = {
      name: 'Tempelhof Airport Street Circuit',
      article: 'Tempelhof Airport Street Circuit',
      flag: null,
    };
    afterEach(() => vi.useRealTimers());

    it('shows the layout of the season before, marked as such, for the newest season only', async () => {
      vi.useFakeTimers({ now: new Date('2026-12-05T12:00:00Z'), toFake: ['Date'] });
      render(
        <FeCircuitPanel season="2026-27" venue={tempelhof} circuit={null} article="2027 Berlin ePrix" />,
      );

      expect(await screen.findByRole('img')).toHaveAccessibleName(/15 поворотов/);
      expect(
        screen.getByText(/Схема сезона 2025–26: на сезон 2026–27 Formula E её ещё не/),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Конфигурация Formula E 2025–26' })).toBeInTheDocument();
    });

    it('does not borrow for a finished season', () => {
      vi.useFakeTimers({ now: new Date('2026-12-05T12:00:00Z'), toFake: ['Date'] });
      render(
        <FeCircuitPanel
          season="2023-24"
          venue={{ name: 'São Paulo Street Circuit', article: 'São Paulo Street Circuit', flag: null }}
          circuit={null}
          article="2024 São Paulo ePrix"
        />,
      );
      expect(screen.queryByRole('img')).not.toBeInTheDocument();
      expect(screen.getByText(/Подтверждённой схемы/)).toBeInTheDocument();
    });
  });
});
