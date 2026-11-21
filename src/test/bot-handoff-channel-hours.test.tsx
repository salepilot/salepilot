// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { db } from '@/mocks/db';
import { botConfigViewModel } from './botTestFixtures';
import { openBotTask, renderBotEditor, seedBotConfig, stubViewport } from './botEditorHarness';

const openHandoff = async () => {
  await renderBotEditor();
  await openBotTask(/traspaso a una persona/i);
};

const channelSwitch = (channel: string) => screen.getByRole('switch', { name: new RegExp(`Horario propio para ${channel}`) });

describe('Bot: traspaso a una persona, horario propio por canal', { timeout: 30_000 }, () => {
  beforeEach(() => {
    db.reset();
    seedBotConfig(botConfigViewModel);
    stubViewport(true);
  });

  it('starts with every channel using the team schedule and no channel-specific controls', async () => {
    await openHandoff();

    for (const channel of ['WhatsApp', 'Instagram', 'Messenger', 'Chat web']) {
      expect(channelSwitch(channel)).not.toBeChecked();
    }
    expect(screen.queryByLabelText('Zona horaria de WhatsApp')).toBeNull();
  });

  it('turns a channel schedule on with its own timezone, and lets the person change it', async () => {
    await openHandoff();

    fireEvent.click(channelSwitch('WhatsApp'));

    const zone = await screen.findByLabelText('Zona horaria de WhatsApp');
    const other = Array.from((zone as HTMLSelectElement).options).find((option) => option.value !== (zone as HTMLSelectElement).value)!;
    fireEvent.change(zone, { target: { value: other.value } });

    await waitFor(() => expect(screen.getByLabelText('Zona horaria de WhatsApp')).toHaveValue(other.value));
  });

  it('keeps each channel independent: turning Instagram on does not turn WhatsApp on', async () => {
    await openHandoff();

    fireEvent.click(channelSwitch('Instagram'));

    expect(await screen.findByLabelText('Zona horaria de Instagram')).toBeInTheDocument();
    expect(channelSwitch('WhatsApp')).not.toBeChecked();
    expect(screen.queryByLabelText('Zona horaria de WhatsApp')).toBeNull();
  });

  it('hides the controls when the channel goes back to the team schedule, and restores them when turned on again', async () => {
    await openHandoff();

    fireEvent.click(channelSwitch('Messenger'));
    await screen.findByLabelText('Zona horaria de Messenger');
    fireEvent.click(channelSwitch('Messenger'));
    await waitFor(() => expect(screen.queryByLabelText('Zona horaria de Messenger')).toBeNull());

    fireEvent.click(channelSwitch('Messenger'));
    expect(await screen.findByLabelText('Zona horaria de Messenger')).toBeInTheDocument();
  });

  it('opens a day in the channel schedule without touching the team schedule', async () => {
    await openHandoff();
    const teamSaturday = screen.getByRole('checkbox', { name: 'Sábado' });
    const teamWasChecked = (teamSaturday as HTMLInputElement).checked;

    fireEvent.click(channelSwitch('Chat web'));
    await screen.findByLabelText('Zona horaria de Chat web');
    const saturdays = screen.getAllByRole('checkbox', { name: 'Sábado' });
    expect(saturdays.length).toBeGreaterThan(1);

    const channelSaturday = saturdays.find((checkbox) => checkbox !== teamSaturday)!;
    fireEvent.click(channelSaturday);

    await waitFor(() => expect(channelSaturday).toBeChecked());
    expect((teamSaturday as HTMLInputElement).checked).toBe(teamWasChecked);
  });

  it('warns on saving when a channel has its own schedule enabled but no day open', async () => {
    await openHandoff();
    fireEvent.click(channelSwitch('WhatsApp'));
    await screen.findByLabelText('Zona horaria de WhatsApp');

    fireEvent.click(screen.getByRole('button', { name: /guardar borrador/i }));

    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(within(screen.getAllByRole('alert')[0]!).queryByText(/./)).not.toBeNull();
  });
});
