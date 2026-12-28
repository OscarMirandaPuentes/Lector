import { ActivityIndicator } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { RegisterOutcome } from '@/lib/books';

import { BookCover } from './book-cover';
import { Banner } from './ui/banner';

export type ScanOrigin = 'camera' | 'manual';

export type ScanState =
  | { status: 'idle' }
  | { status: 'busy'; code: string }
  | { status: 'done'; outcome: RegisterOutcome; origin: ScanOrigin };

type ScanBannerProps = {
  state: ScanState;
  onDismiss: () => void;
  onUndo: (id: string) => void;
  onOpen: (id: string) => void;
  onAddManually: (isbn: string) => void;
  onRetry: (isbn: string) => void;
};

// Traduce el resultado del escaneo a un aviso con sus acciones.
export function ScanBanner({ state, onDismiss, onUndo, onOpen, onAddManually, onRetry }: ScanBannerProps) {
  const { colors } = useTheme();

  if (state.status === 'idle') return null;

  if (state.status === 'busy') {
    return (
      <Banner title="Buscando..." message={state.code} leading={<ActivityIndicator color={colors.accent} />} />
    );
  }

  const { outcome, origin } = state;
  switch (outcome.kind) {
    case 'saved':
      return (
        <Banner
          title={outcome.item.title}
          message={['Guardado', outcome.item.creators.join(', ')].filter(Boolean).join(' · ')}
          leading={<BookCover uri={outcome.item.coverUrl} width={36} />}
          actions={[
            { label: 'Deshacer', onPress: () => onUndo(outcome.item.id) },
            { label: 'Ver', onPress: () => onOpen(outcome.item.id) },
          ]}
          onDismiss={onDismiss}
        />
      );
    case 'duplicate':
      return (
        <Banner
          title="Ya está en tu colección"
          message={outcome.item.title}
          icon="checkmark-circle-outline"
          actions={[{ label: 'Ver', onPress: () => onOpen(outcome.item.id) }]}
          onDismiss={onDismiss}
        />
      );
    case 'not_found':
      return (
        <Banner
          title="No encontrado"
          message={`No hay datos para el ISBN ${outcome.isbn}.`}
          icon="help-circle-outline"
          iconTone="muted"
          actions={[{ label: 'Agregar a mano', onPress: () => onAddManually(outcome.isbn) }]}
          onDismiss={onDismiss}
        />
      );
    case 'error':
      return (
        <Banner
          title={outcome.reason === 'network' ? 'Sin conexión' : 'Servicio no disponible'}
          message={
            outcome.reason === 'network'
              ? 'Revisa tu conexión e intenta de nuevo.'
              : 'Las fuentes de datos no respondieron.'
          }
          icon={outcome.reason === 'network' ? 'cloud-offline-outline' : 'alert-circle-outline'}
          iconTone="danger"
          actions={[
            { label: 'Agregar a mano', onPress: () => onAddManually(outcome.isbn) },
            { label: 'Reintentar', onPress: () => onRetry(outcome.isbn) },
          ]}
          onDismiss={onDismiss}
        />
      );
    case 'invalid':
      return (
        <Banner
          title={origin === 'camera' ? 'No es un libro' : 'ISBN no válido'}
          message={
            origin === 'camera'
              ? `El código ${outcome.code} no corresponde a un ISBN.`
              : 'Revisa los dígitos: debe tener 10 o 13.'
          }
          icon="close-circle-outline"
          iconTone="muted"
          onDismiss={onDismiss}
        />
      );
  }
}
