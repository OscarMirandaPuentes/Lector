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
  return (
    <>
      <DateBox label="Finished" value={item.finishedAt} onPress={() => setIsOpen(true)} />
      {isOpen && <FinishPicker title="Finished" value={item} onChange={onChange} onClose={() => setIsOpen(false)} />}
    </>
  );
}

type FinishPickerProps = {
  title: string;
  value: Pick<Item, 'finishedAt' | 'startedAt' | 'releaseYear'>;
  onChange: (finishedAt: string | null) => void;
  onClose: () => void;
};

// The dialog on its own, also for one season of a series.
export function FinishPicker({ title, value, onChange, onClose }: FinishPickerProps) {
  const { finishedAt, startedAt, releaseYear } = value;
  const choose = (next: string | null) => {
    onClose();
    onChange(next);
  };
  // Nothing is finished before it is started.
  const years = yearChoices(todayDate(), Math.max(releaseYear ?? 0, Number(startedAt?.slice(0, 4) ?? 0)));
  return (
    <Dialog title={title} onClose={onClose}>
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
            onClose();
            openCalendar({ value: finishedAt, minimum: startedAt, onChange });
          }}
        />
        {finishedAt && <TextButton variant="plain" label="Clear" onPress={() => choose(null)} />}
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  choices: {
    gap: Spacing.md,
  },
});
