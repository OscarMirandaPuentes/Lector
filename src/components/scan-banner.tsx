import { ActivityIndicator } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { RegisterOutcome } from '@/lib/books';
import type { SavedVolume } from '@/lib/volumes';

import { ItemCover } from './item-cover';
import { Banner } from './ui/banner';

export type ScanState =
  | { status: 'idle' }
  | { status: 'busy'; code: string }
  | { status: 'done'; outcome: RegisterOutcome };

type ScanBannerProps = {
  state: ScanState;
  onDismiss: () => void;
  onUndo: (saved: SavedVolume) => void;
  onOpen: (id: string) => void;
  onAddManually: (isbn: string) => void;
  onRetry: (isbn: string) => void;
};

// Where the book went. Without its number, the user has to type it in the details.
function describeSaved({ item, group, previous }: SavedVolume): string {
  if (group === null) return ['Saved', item.creators.join(', ')].filter(Boolean).join(' · ');
  if (previous) return `Data added to volume ${item.volume} of ${group}`;
  return item.volume === null ? `Saved in ${group}. Open it to type its volume.` : `Saved as volume ${item.volume} of ${group}`;
}

// Turns the scan outcome into a banner with its actions.
export function ScanBanner({ state, onDismiss, onUndo, onOpen, onAddManually, onRetry }: ScanBannerProps) {
  const { colors } = useTheme();

  if (state.status === 'idle') return null;

  if (state.status === 'busy') {
    return (
      <Banner title="Searching..." message={state.code} leading={<ActivityIndicator color={colors.accent} />} />
    );
  }

  const { outcome } = state;
  switch (outcome.kind) {
    case 'saved':
      return (
        <Banner
          title={outcome.item.title}
          message={describeSaved(outcome)}
          leading={<ItemCover uri={outcome.item.coverUrl} width={36} />}
          actions={[
            { label: 'Undo', onPress: () => onUndo(outcome) },
            { label: 'View', onPress: () => onOpen(outcome.item.id) },
          ]}
          onDismiss={onDismiss}
        />
      );
    case 'duplicate':
      return (
        <Banner
          title="Already in your collection"
          message={outcome.item.title}
          icon="checkmark-circle-outline"
          actions={[{ label: 'View', onPress: () => onOpen(outcome.item.id) }]}
          onDismiss={onDismiss}
        />
      );
    case 'not_found':
      return (
        <Banner
          title="Not found"
          message={`No data for ISBN ${outcome.isbn}.`}
          icon="help-circle-outline"
          iconTone="muted"
          actions={[{ label: 'Add manually', onPress: () => onAddManually(outcome.isbn) }]}
          onDismiss={onDismiss}
        />
      );
    case 'error':
      return (
        <Banner
          title={outcome.reason === 'network' ? 'No connection' : 'Service unavailable'}
          message={
            outcome.reason === 'network'
              ? 'Check your connection and try again.'
              : 'The data sources did not respond.'
          }
          icon={outcome.reason === 'network' ? 'cloud-offline-outline' : 'alert-circle-outline'}
          iconTone="danger"
          actions={[
            { label: 'Add manually', onPress: () => onAddManually(outcome.isbn) },
            { label: 'Retry', onPress: () => onRetry(outcome.isbn) },
          ]}
          onDismiss={onDismiss}
        />
      );
    case 'invalid':
      return (
        <Banner
          title="Not a book"
          message={`Code ${outcome.code} is not an ISBN.`}
          icon="close-circle-outline"
          iconTone="muted"
          onDismiss={onDismiss}
        />
      );
  }
}
