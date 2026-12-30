import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { todayDate } from '@/lib/tracking';
import type { Item } from '@/lib/types';
import { yearChoices } from '@/lib/years';

import { DateBox, openCalendar } from './ui/date-field';
import { Dialog } from './ui/dialog';
import { Select } from './ui/select';
import { TextButton } from './ui/text-button';

type FinishFieldProps = {
  item: Item;
  onChange: (finishedAt: string | null) => void;
};

// Finish date of an item: the exact day, or only the year when the user does not remember more.
export function FinishField({ item, onChange }: FinishFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { finishedAt, startedAt, releaseYear } = item;
  const close = () => setIsOpen(false);
  const choose = (value: string | null) => {
    close();
    onChange(value);
  };
  // Nothing is finished before it is started.
  const years = yearChoices(todayDate(), Math.max(releaseYear ?? 0, Number(startedAt?.slice(0, 4) ?? 0)));

  return (
    <>
      <DateBox label="Finished" value={finishedAt} onPress={() => setIsOpen(true)} />
      {isOpen && (
        <Dialog title="Finished" onClose={close}>
          <View style={styles.choices}>
            <Select
              label="Only the year"
              options={years.map((year) => ({ value: year, label: year }))}
              value={finishedAt?.length === 4 ? finishedAt : ''}
              onChange={choose}
            />
            <TextButton
              icon="calendar-outline"
              label="Exact date"
              onPress={() => {
                close();
                openCalendar({ value: finishedAt, minimum: startedAt, onChange });
              }}
            />
            {finishedAt && <TextButton variant="plain" label="Clear" onPress={() => choose(null)} />}
          </View>
        </Dialog>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  choices: {
    gap: Spacing.md,
  },
});
